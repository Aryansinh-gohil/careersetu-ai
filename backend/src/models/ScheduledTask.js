import mongoose from 'mongoose';

const scheduledTaskSchema = new mongoose.Schema(
  {
    taskType: {
      type: String,
      enum: [
        'DISCOVER_IT_JOBS',
        'DISCOVER_GOVERNMENT_JOBS',
        'VERIFY_EXISTING_JOBS',
        'MONITOR_COMPANIES',
        'TRACK_RECRUITMENT_EVENTS',
        'EVALUATE_AGENT',
        'PREPARE_APPLICATION_DRAFTS',
        'GENERATE_DAILY_BRIEFING',
        'SEND_NOTIFICATIONS',
        'CHECK_DEADLINES',
        'CLEAN_TEMPORARY_DATA',
      ],
      required: true,
    },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: [
        'PENDING',
        'CLAIMED',
        'RUNNING',
        'COMPLETED',
        'FAILED',
        'RETRY_PENDING',
        'DEAD_LETTER',
        'CANCELLED',
      ],
      default: 'PENDING',
      index: true,
    },
    priority: { type: Number, default: 5 },
    scheduledFor: { type: Date, default: Date.now, index: true },
    attemptCount: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    leaseExpiresAt: { type: Date, default: null, index: true },
    workerId: { type: String, default: null },
    checkpoint: { type: mongoose.Schema.Types.Mixed, default: null },
    idempotencyKey: { type: String, default: null },
    lastError: { type: String, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

scheduledTaskSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
scheduledTaskSchema.index({ status: 1, scheduledFor: 1, priority: -1 });

const discoveryRunSchema = new mongoose.Schema(
  {
    trigger: { type: String, enum: ['CRON', 'MANUAL', 'ADMIN', 'AGENT'], required: true },
    category: { type: String, enum: ['IT', 'GOVERNMENT', 'COMPANY', 'ALL'], default: 'ALL' },
    status: { type: String, enum: ['RUNNING', 'COMPLETED', 'PARTIAL', 'FAILED'], default: 'RUNNING' },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    stats: {
      sourcesChecked: { type: Number, default: 0 },
      newRecords: { type: Number, default: 0 },
      updatedRecords: { type: Number, default: 0 },
      duplicatesPrevented: { type: Number, default: 0 },
      failures: { type: Number, default: 0 },
    },
    errors: [{ sourceId: String, message: String }],
  },
  { timestamps: true, suppressReservedKeysWarning: true }
);

export const ScheduledTask = mongoose.model('ScheduledTask', scheduledTaskSchema);
export const DiscoveryRun = mongoose.model('DiscoveryRun', discoveryRunSchema);
