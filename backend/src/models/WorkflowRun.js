import mongoose from 'mongoose';

export const WORKFLOW_STATUSES = Object.freeze([
  'CREATED',
  'PLANNING',
  'RUNNING',
  'WAITING_FOR_APPROVAL',
  'WAITING_FOR_INFORMATION',
  'PAUSED',
  'RETRY_SCHEDULED',
  'COMPLETED',
  'PARTIALLY_COMPLETED',
  'FAILED',
  'CANCELLED',
]);

const workflowStepSchema = new mongoose.Schema(
  {
    workflowRunId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkflowRun',
      required: true,
      index: true,
    },
    stepId: { type: String, required: true },
    order: { type: Number, required: true },
    dependsOn: [{ type: String }],
    skillName: { type: String, required: true },
    toolName: { type: String, required: true },
    validatedArgs: { type: mongoose.Schema.Types.Mixed, default: {} },
    riskLevel: { type: String, default: 'READ_ONLY' },
    status: {
      type: String,
      enum: ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'SKIPPED', 'CANCELLED'],
      default: 'PENDING',
    },
    attemptCount: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    resultSummary: { type: mongoose.Schema.Types.Mixed, default: null },
    errorCode: { type: String, default: null },
    errorMessage: { type: String, default: null },
    checkpoint: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

workflowStepSchema.index({ workflowRunId: 1, stepId: 1 }, { unique: true });

const workflowRunSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    goal: { type: String, required: true },
    intent: { type: String, required: true },
    subIntents: [{ type: String }],
    activatedSkills: [{ type: String }],
    status: { type: String, enum: WORKFLOW_STATUSES, default: 'CREATED', index: true },
    verificationVerdict: {
      type: String,
      enum: [
        'SUCCESS',
        'PARTIAL_SUCCESS',
        'FAILED',
        'WAITING_FOR_APPROVAL',
        'WAITING_FOR_INFORMATION',
        'BUDGET_EXCEEDED',
        'SOURCE_UNAVAILABLE',
        null,
      ],
      default: null,
    },
    replanCount: { type: Number, default: 0 },
    toolCallCount: { type: Number, default: 0 },
    aiRequestCount: { type: Number, default: 0 },
    cancelRequested: { type: Boolean, default: false },
    checkpointState: { type: mongoose.Schema.Types.Mixed, default: {} },
    pendingApprovalIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ApprovalRequest' }],
    errorSummary: { type: String, default: null },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const WorkflowRun = mongoose.model('WorkflowRun', workflowRunSchema);
export const WorkflowStep = mongoose.model('WorkflowStep', workflowStepSchema);
