import mongoose from 'mongoose';
import { AGENT_STATUSES, AGENT_TYPES } from '@careersetu/shared';

const agentConfigSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    type: { type: String, enum: AGENT_TYPES, required: true },
    status: { type: String, enum: AGENT_STATUSES, default: 'ACTIVE', index: true },
    enabled: { type: Boolean, default: true },
    schedule: {
      frequency: { type: String, enum: ['DAILY', 'WEEKLY', 'MANUAL'], default: 'DAILY' },
      preferredTime: { type: String, default: '08:00' },
      timezone: { type: String, default: 'Asia/Kolkata' },
      nextRunAt: { type: Date, default: null, index: true },
      lastRunAt: { type: Date, default: null },
    },
    filters: {
      roles: [{ type: String }],
      skills: [{ type: String }],
      locations: [{ type: String }],
      boards: [{ type: String }],
      maximumExperienceYears: { type: Number, default: null },
      minimumMatchScore: { type: Number, default: 65 },
      jobTypes: [{ type: String }],
      includeRemote: { type: Boolean, default: true },
    },
    actions: {
      saveMatchingJobs: { type: Boolean, default: true },
      prepareApplicationDrafts: { type: Boolean, default: false },
      maximumDraftsPerRun: { type: Number, default: 3 },
      sendNotifications: { type: Boolean, default: true },
      sendEmailsAutomatically: { type: Boolean, default: false },
    },
    limits: {
      maximumResults: { type: Number, default: 20 },
      maximumAiRequests: { type: Number, default: 5 },
    },
    lastError: { type: String, default: null },
  },
  { timestamps: true }
);

agentConfigSchema.index({ status: 1, 'schedule.nextRunAt': 1 });

const agentRunSchema = new mongoose.Schema(
  {
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AgentConfig',
      required: true,
      index: true,
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['RUNNING', 'COMPLETED', 'FAILED', 'RATE_LIMITED'],
      default: 'RUNNING',
    },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    statistics: {
      sourcesChecked: { type: Number, default: 0 },
      jobsDiscovered: { type: Number, default: 0 },
      jobsMatched: { type: Number, default: 0 },
      draftsPrepared: { type: Number, default: 0 },
      notificationsCreated: { type: Number, default: 0 },
    },
    errors: [{ type: String }],
    resultReferences: [{ type: mongoose.Schema.Types.Mixed }],
    usage: {
      aiRequests: { type: Number, default: 0 },
      externalRequests: { type: Number, default: 0 },
    },
  },
  { timestamps: true, suppressReservedKeysWarning: true }
);

export const AgentConfig = mongoose.model('AgentConfig', agentConfigSchema);
export const AgentRun = mongoose.model('AgentRun', agentRunSchema);
