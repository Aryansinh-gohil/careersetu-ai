import { WorkflowRun, WorkflowStep } from '../../models/WorkflowRun.js';

export async function createWorkflowRunRecord({
  userId,
  conversationId = null,
  goal,
  intent,
  subIntents = [],
  activatedSkills = [],
}) {
  return WorkflowRun.create({
    userId,
    conversationId,
    goal,
    intent,
    subIntents,
    activatedSkills,
    status: 'PLANNING',
  });
}

export async function persistPlanSteps(workflowRunId, steps = []) {
  const docs = steps.map((step, idx) => ({
    workflowRunId,
    stepId: step.stepId,
    order: idx + 1,
    dependsOn: step.dependsOn || [],
    skillName: step.skillName,
    toolName: step.toolName,
    validatedArgs: step.args || {},
    riskLevel: step.riskLevel || 'READ_ONLY',
    status: 'PENDING',
  }));
  if (docs.length > 0) {
    await WorkflowStep.insertMany(docs);
  }
  await WorkflowRun.findByIdAndUpdate(workflowRunId, { $set: { status: 'RUNNING' } });
}

export async function isCancellationRequested(workflowRunId) {
  const run = await WorkflowRun.findById(workflowRunId).select('cancelRequested status').lean();
  return Boolean(run?.cancelRequested || run?.status === 'CANCELLED');
}

export async function markStepCompleted(workflowRunId, stepId, resultSummary, attempts = 1) {
  await WorkflowStep.findOneAndUpdate(
    { workflowRunId, stepId },
    {
      $set: {
        status: 'COMPLETED',
        attemptCount: attempts,
        completedAt: new Date(),
        resultSummary,
      },
    }
  );
}

export async function markStepFailed(workflowRunId, stepId, errorMessage, attempts = 1) {
  await WorkflowStep.findOneAndUpdate(
    { workflowRunId, stepId },
    {
      $set: {
        status: 'FAILED',
        attemptCount: attempts,
        completedAt: new Date(),
        errorMessage,
      },
    }
  );
}

export async function finalizeWorkflowRun(workflowRunId, { status, verdict, toolCallCount, replanCount, checkpointState, pendingApprovalIds = [], errorSummary = null }) {
  return WorkflowRun.findByIdAndUpdate(
    workflowRunId,
    {
      $set: {
        status,
        verificationVerdict: verdict,
        toolCallCount,
        replanCount,
        checkpointState,
        pendingApprovalIds,
        errorSummary,
        completedAt: new Date(),
      },
    },
    { new: true }
  );
}

export async function getResumableWorkflowSteps(workflowRunId) {
  return WorkflowStep.find({
    workflowRunId,
    status: { $in: ['PENDING', 'FAILED'] },
  })
    .sort({ order: 1 })
    .lean();
}
