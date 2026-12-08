import mongoose from 'mongoose';

const jobSourceSchema = new mongoose.Schema(
  {
    sourceId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ['IT', 'GOVERNMENT', 'COMPANY'], required: true },
    adapterType: {
      type: String,
      enum: ['GREENHOUSE', 'LEVER', 'REMOTIVE', 'OJAS_GUJARAT', 'GPSC_GUJARAT', 'CAREER_PAGE'],
      required: true,
    },
    baseUrl: { type: String, required: true },
    config: { type: mongoose.Schema.Types.Mixed, default: {} },
    enabled: { type: Boolean, default: true },
    officialStatus: {
      type: String,
      enum: ['OFFICIAL_GOVT', 'EMPLOYER_ATS', 'PUBLIC_AGGREGATOR'],
      default: 'EMPLOYER_ATS',
    },
    healthStatus: {
      type: String,
      enum: [
        'HEALTHY',
        'DEGRADED',
        'FAILED',
        'RATE_LIMITED',
        'BLOCKED',
        'MANUAL_REVIEW_REQUIRED',
        'DISABLED',
      ],
      default: 'HEALTHY',
    },
    lastCheckedAt: { type: Date, default: null },
    lastSuccessAt: { type: Date, default: null },
    lastFailureAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    consecutiveFailures: { type: Number, default: 0 },
    totalRuns: { type: Number, default: 0 },
    totalSuccesses: { type: Number, default: 0 },
    lastDiscoveredCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const JobSource = mongoose.model('JobSource', jobSourceSchema);
