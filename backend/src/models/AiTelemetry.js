import mongoose from 'mongoose';

const aiCacheSchema = new mongoose.Schema(
  {
    cacheKey: { type: String, required: true, unique: true },
    taskType: { type: String, required: true },
    model: { type: String, required: true },
    response: { type: mongoose.Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

aiCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const aiUsageSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'AgentConfig', default: null },
    taskType: { type: String, required: true },
    model: { type: String, required: true },
    promptTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
    estimatedCostUsd: { type: Number, default: 0 },
    cacheHit: { type: Boolean, default: false },
    error: { type: String, default: null },
    dateKey: { type: String, required: true, index: true }, // YYYY-MM-DD in IST
  },
  { timestamps: true }
);

const toolExecutionLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    toolName: { type: String, required: true },
    argsSummary: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['SUCCESS', 'DENIED', 'FAILED'], required: true },
    durationMs: { type: Number, default: 0 },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

export const AiCache = mongoose.model('AiCache', aiCacheSchema);
export const AiUsage = mongoose.model('AiUsage', aiUsageSchema);
export const ToolExecutionLog = mongoose.model('ToolExecutionLog', toolExecutionLogSchema);
