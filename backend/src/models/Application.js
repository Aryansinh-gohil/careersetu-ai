import mongoose from 'mongoose';
import { APPLICATION_STATUSES } from '@careersetu/shared';

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES, required: true },
    note: { type: String, default: '' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'ItJob', default: null },
    governmentJobId: { type: mongoose.Schema.Types.ObjectId, ref: 'GovernmentJob', default: null },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    companyName: { type: String, default: '' },
    jobTitle: { type: String, default: '' },
    applicationType: {
      type: String,
      enum: [
        'VERIFIED_VACANCY',
        'COMPANY_OUTREACH',
        'INTERNSHIP',
        'FULL_TIME',
        'FOLLOW_UP',
        'REFERRAL',
        'GOVERNMENT_PORTAL',
      ],
      default: 'VERIFIED_VACANCY',
    },
    recipientEmail: { type: String, lowercase: true, trim: true, default: null },
    recipientSource: {
      type: String,
      enum: ['VERIFIED_JOB_POSTING', 'VERIFIED_COMPANY_PAGE', 'USER_PROVIDED', 'EXTERNAL_PORTAL'],
      default: 'USER_PROVIDED',
    },
    subject: { type: String, default: '' },
    body: { type: String, default: '' },
    draftHash: { type: String, default: null },
    draftVersion: { type: Number, default: 1 },
    resumeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume', default: null },
    status: { type: String, enum: APPLICATION_STATUSES, default: 'DRAFT', index: true },
    idempotencyKey: { type: String, default: null },
    gmailMessageId: { type: String, default: null },
    gmailThreadId: { type: String, default: null },
    sentAt: { type: Date, default: null },
    followUpDate: { type: Date, default: null },
    interviewDate: { type: Date, default: null },
    replyStatus: { type: String, enum: ['UNKNOWN', 'REPLIED', 'NO_REPLY'], default: 'UNKNOWN' },
    notes: { type: String, default: '' },
    generatedByAgentId: { type: mongoose.Schema.Types.ObjectId, ref: 'AgentConfig', default: null },
    lastSendError: { type: String, default: null },
    statusHistory: [statusHistorySchema],
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

applicationSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
applicationSchema.index({ userId: 1, sentAt: -1 });

const approvalRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    approvedDraftHash: { type: String, required: true },
    approvedRecipient: { type: String, required: true },
    approvedSubject: { type: String, required: true },
    approvedResumeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume', default: null },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'INVALIDATED', 'EXECUTED'],
      default: 'PENDING',
    },
    reviewedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

export const Application = mongoose.model('Application', applicationSchema);
export const ApprovalRequest = mongoose.model('ApprovalRequest', approvalRequestSchema);
