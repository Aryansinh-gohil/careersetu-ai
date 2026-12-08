import { executeToolSafely } from '../tools/toolExecutor.js';
import { withStepRetry } from '../runtime/retryPolicy.js';
import { checkExecutionBudget } from '../guardrails/budgetGuard.js';
import {
  isCancellationRequested,
  markStepCompleted,
  markStepFailed,
} from '../runtime/checkpointManager.js';
import { logOrchestrationEvent } from '../runtime/executionLogger.js';

export async function executeWorkflowPlan({
  workflowRunId,
  plan,
  executionContext,
  intentResult,
}) {
  const stepResults = new Map();
  const progressEvents = [];
  const completedSteps = [];
  const failedSteps = [];
  const pendingApprovalIds = [];

  for (const step of plan.steps) {
    if (await isCancellationRequested(workflowRunId)) {
      executionContext.status = 'CANCELLED';
      progressEvents.push({ stepId: step.stepId, status: 'CANCELLED', label: 'Workflow cancelled by user' });
      break;
    }

    const budget = await checkExecutionBudget(executionContext);
    if (!budget.ok) {
      executionContext.status = 'BUDGET_EXCEEDED';
      failedSteps.push({ stepId: step.stepId, error: budget.reason });
      break;
    }

    // Check dependencies
    const unmetDep = (step.dependsOn || []).find((depId) => !stepResults.has(depId));
    if (unmetDep && executionContext.replanCount < executionContext.limits.maximumReplanAttempts) {
      executionContext.replanCount += 1;
      progressEvents.push({
        stepId: step.stepId,
        status: 'REPLANNED',
        label: `Replanning around missing dependency ${unmetDep}`,
      });
    }

    executionContext.stepCount += 1;
    progressEvents.push({
      stepId: step.stepId,
      skillName: step.skillName,
      toolName: step.toolName,
      status: 'RUNNING',
      label: describeStep(step),
    });

    const outcome = await withStepRetry(
      () => executeToolSafely(step.toolName, step.args, executionContext),
      executionContext.limits.maximumRetriesPerStep
    );

    if (outcome.ok) {
      stepResults.set(step.stepId, outcome.data);
      completedSteps.push({ stepId: step.stepId, toolName: step.toolName, data: outcome.data });
      await markStepCompleted(workflowRunId, step.stepId, summarizeResult(outcome.data), outcome.attempts);
      logOrchestrationEvent('step_completed', {
        runId: executionContext.runId,
        workflowId: workflowRunId,
        userId: executionContext.userId,
        intent: executionContext.intent,
        status: 'COMPLETED',
      });
    } else {
      failedSteps.push({ stepId: step.stepId, toolName: step.toolName, error: outcome.error });
      await markStepFailed(workflowRunId, step.stepId, outcome.error, outcome.attempts);
    }
  }

  // Dynamic follow-up step: if user requested APPLICATION_DRAFT in a multi-step workflow and search_it_jobs succeeded
  if (
    executionContext.status !== 'CANCELLED' &&
    (intentResult.intent === 'APPLICATION_DRAFT' || intentResult.subIntents.includes('APPLICATION_DRAFT'))
  ) {
    const foundJobs = stepResults.get('search_it_jobs') || [];
    const maxDrafts = Math.min(3, intentResult.entities?.maximumDrafts || 3);
    const eligibleJobs = Array.isArray(foundJobs)
      ? foundJobs.filter((j) => j.verifiedRecruitmentEmail).slice(0, maxDrafts)
      : [];

    for (const job of eligibleJobs) {
      const budget = await checkExecutionBudget(executionContext);
      if (!budget.ok) break;
      const draftRes = await executeToolSafely(
        'prepareApplicationDraft',
        { jobId: job._id },
        executionContext
      );
      if (draftRes.ok && draftRes.data?._id) {
        completedSteps.push({ stepId: `draft_${job._id}`, toolName: 'prepareApplicationDraft', data: draftRes.data });
        pendingApprovalIds.push(draftRes.data._id);
      } else if (!draftRes.ok) {
        failedSteps.push({ stepId: `draft_${job._id}`, toolName: 'prepareApplicationDraft', error: draftRes.error });
      }
    }
  }

  return {
    stepResults,
    completedSteps,
    failedSteps,
    pendingApprovalIds,
    progressEvents,
  };
}

function describeStep(step) {
  const labels = {
    getUserProfile: 'Loading authorized profile context',
    searchITJobs: 'Searching verified IT vacancies',
    discoverITJobs: 'Checking permitted IT job sources',
    searchGovernmentJobs: 'Searching official government recruitments',
    discoverGovernmentJobs: 'Checking official government portals',
    searchCompanies: 'Checking Gujarat IT company directory',
    analyzeResume: 'Analyzing stored resume',
    getApplicationHistory: 'Checking application tracker history',
    getRecruitmentEvents: 'Checking recruitment lifecycle events',
    getUpcomingDeadlines: 'Checking upcoming deadlines',
  };
  return labels[step.toolName] || `Running ${step.toolName}`;
}

function summarizeResult(data) {
  if (Array.isArray(data)) return { count: data.length };
  if (data && typeof data === 'object') return { keys: Object.keys(data).slice(0, 8) };
  return { value: String(data) };
}
