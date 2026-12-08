import { CHAT_MODES } from '@careersetu/shared';
import { env } from '../../config/environment.js';
import { UserProfile } from '../../models/UserProfile.js';
import { UserPreferences } from '../../models/UserPreferences.js';
import { generateWithGemini } from '../gemini.client.js';
import { MASTER_ORCHESTRATOR_PROMPT } from '../prompts/system.prompt.js';
import { buildMinimizedProfileContext } from '../guardrails/privacyGuard.js';
import { getAuthorizedMemoriesForContext } from '../memory/memoryManager.js';
import { getGeminiToolDeclarations } from '../tools/toolRegistry.js';
import { executeToolSafely } from '../tools/toolExecutor.js';
import { createExecutionContext } from '../runtime/executionContext.js';
import {
  createWorkflowRunRecord,
  finalizeWorkflowRun,
  persistPlanSteps,
} from '../runtime/checkpointManager.js';
import { logOrchestrationEvent } from '../runtime/executionLogger.js';
import { recognizeIntent } from './intentRouter.js';
import { selectAndActivateSkills } from './skillSelector.js';
import { buildValidatedPlan } from './planner.js';
import { executeWorkflowPlan } from './workflowExecutor.js';
import { verifyWorkflowOutcome } from './resultVerifier.js';
import {
  collectStructuredCardsAndCitations,
  composeDeterministicSummary,
} from './responseComposer.js';

export async function orchestrateUserRequest({
  userId,
  userRole = 'user',
  conversationId = null,
  userMessage,
  history = [],
  mode = CHAT_MODES.AUTO,
  model = null,
}) {
  // 1. Intent Recognition
  const intentResult = recognizeIntent(userMessage, mode);

  // 2. Progressive Skill Selection (Level 1 -> Level 2)
  const { skillNames, activatedSkills, allowedTools } = await selectAndActivateSkills({
    intent: intentResult.intent,
    subIntents: intentResult.subIntents,
  });

  // 3. Execution Context & Persistent Workflow Run
  const executionContext = createExecutionContext({
    userId,
    userRole,
    conversationId,
    channel: 'CHAT_LOOP',
    intent: intentResult.intent,
    activatedSkills: skillNames,
    allowedToolsFromSkills: allowedTools,
  });

  const workflowRun = await createWorkflowRunRecord({
    userId,
    conversationId,
    goal: userMessage.slice(0, 500),
    intent: intentResult.intent,
    subIntents: intentResult.subIntents,
    activatedSkills: skillNames,
  });

  logOrchestrationEvent('workflow_started', {
    runId: executionContext.runId,
    workflowId: workflowRun._id,
    userId,
    intent: intentResult.intent,
    status: 'PLANNING',
  });

  // 4. Plan Generation & Backend Validation
  const plan = buildValidatedPlan({
    goal: userMessage,
    intentResult,
    allowedTools,
    maximumSteps: executionContext.limits.maximumSteps,
  });

  await persistPlanSteps(workflowRun._id, plan.steps);

  // 5. Execute Validated Deterministic Plan Steps
  const execResult = await executeWorkflowPlan({
    workflowRunId: workflowRun._id,
    plan,
    executionContext,
    intentResult,
  });

  // 6. Optional Gemini Function-Calling + Natural Language Synthesis
  const [profile, prefs, memories] = await Promise.all([
    UserProfile.findOne({ userId }).lean(),
    UserPreferences.findOne({ userId }).lean(),
    getAuthorizedMemoriesForContext(userId, 12),
  ]);
  const minimizedContext = {
    ...buildMinimizedProfileContext(profile || {}, prefs || {}),
    memories: memories.map((m) => ({ category: m.category, key: m.key, value: m.value })),
  };
  const skillInstructionsBlock = activatedSkills
    .map((s) => `### Skill: ${s.name}\n${s.instructions.slice(0, 800)}`)
    .join('\n\n');

  const preGathered = execResult.completedSteps.map((s) => ({
    tool: s.toolName,
    result: s.data,
  }));

  const promptContents = [
    ...history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    {
      role: 'user',
      parts: [
        {
          text: `Activated Skills:\n${skillInstructionsBlock}\n\nAuthorized User Context: ${JSON.stringify(minimizedContext)}\nExecuted Tool Data: ${JSON.stringify(preGathered)}\n\nUser Message: ${userMessage}`,
        },
      ],
    },
  ];

  const scopedDeclarations =
    mode === CHAT_MODES.GENERAL_CHAT ? null : getGeminiToolDeclarations(allowedTools);

  let geminiText = null;
  let geminiReason = null;

  let aiResp = await generateWithGemini({
    userId,
    taskType: `ORCH_${intentResult.intent}`,
    model: model || env.GEMINI_MODEL,
    systemInstruction: MASTER_ORCHESTRATOR_PROMPT,
    contents: promptContents,
    tools: scopedDeclarations,
  });

  if (aiResp.available) {
    let loopIterations = 0;
    const loopContents = [...promptContents];

    while (
      aiResp.functionCalls &&
      aiResp.functionCalls.length > 0 &&
      loopIterations < env.GEMINI_MAX_TOOL_CALLS &&
      executionContext.toolCallCount < executionContext.limits.maximumToolCalls
    ) {
      loopIterations += 1;
      const fnResponses = [];
      for (const fc of aiResp.functionCalls) {
        const res = await executeToolSafely(fc.name, fc.args || {}, executionContext);
        if (res.ok) {
          execResult.completedSteps.push({ stepId: `ai_${fc.name}_${loopIterations}`, toolName: fc.name, data: res.data });
        } else {
          execResult.failedSteps.push({ stepId: `ai_${fc.name}_${loopIterations}`, toolName: fc.name, error: res.error });
        }
        fnResponses.push({
          functionResponse: {
            name: fc.name,
            response: { result: res.ok ? res.data : { error: res.error } },
          },
        });
      }
      loopContents.push({
        role: 'model',
        parts: aiResp.functionCalls.map((fc) => ({ functionCall: fc })),
      });
      loopContents.push({ role: 'user', parts: fnResponses });

      aiResp = await generateWithGemini({
        userId,
        taskType: `ORCH_${intentResult.intent}_SYNTHESIS`,
        model: model || env.GEMINI_MODEL,
        systemInstruction: MASTER_ORCHESTRATOR_PROMPT,
        contents: loopContents,
        tools: scopedDeclarations,
      });
      if (!aiResp.available) break;
    }

    if (aiResp.available && aiResp.text) {
      geminiText = aiResp.text;
    }
  } else {
    geminiReason = aiResp.reason;
  }

  // 7. Result Verification
  const verification = verifyWorkflowOutcome({
    executionContext,
    completedSteps: execResult.completedSteps,
    failedSteps: execResult.failedSteps,
    pendingApprovalIds: execResult.pendingApprovalIds,
    intentResult,
  });

  await finalizeWorkflowRun(workflowRun._id, {
    status: verification.workflowStatus,
    verdict: verification.verdict,
    toolCallCount: executionContext.toolCallCount,
    replanCount: executionContext.replanCount,
    checkpointState: { completedStepIds: execResult.completedSteps.map((s) => s.stepId) },
    pendingApprovalIds: execResult.pendingApprovalIds,
    errorSummary: verification.warnings.length ? verification.warnings.join('; ') : null,
  });

  // 8. Response Composition
  const { structuredCards, citations } = collectStructuredCardsAndCitations(execResult.completedSteps);
  const content =
    geminiText ||
    composeDeterministicSummary({
      intentResult,
      structuredCards,
      verification,
      geminiUnavailableReason: geminiReason,
    });

  return {
    workflowId: String(workflowRun._id),
    verdict: verification.verdict,
    workflowStatus: verification.workflowStatus,
    activatedSkills: skillNames,
    content,
    intent: intentResult.intent,
    subIntents: intentResult.subIntents,
    structuredCards,
    citations,
    toolsUsed: execResult.completedSteps.map((s) => s.toolName),
    progressEvents: execResult.progressEvents,
    modelUsed: geminiText ? model || env.GEMINI_MODEL : 'deterministic-orchestrator',
    followUpSuggestions: buildFollowUps(intentResult.intent),
  };
}

function buildFollowUps(intent) {
  if (intent === 'GOVERNMENT_JOB_SEARCH' || intent === 'GOVERNMENT_ELIGIBILITY_CHECK') {
    return ['Check missing profile fields for eligibility', 'Show official notification sources'];
  }
  if (intent === 'APPLICATION_DRAFT' || intent === 'MULTI_STEP_WORKFLOW') {
    return ['Open Application Approval Center', 'Check my application tracker'];
  }
  return ['Search Gujarat IT internships', 'Check official government recruitments'];
}
