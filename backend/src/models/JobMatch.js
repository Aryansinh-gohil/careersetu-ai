import mongoose from 'mongoose';

const jobMatchSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'ItJob', required: true },
    algorithmVersion: { type: String, required: true, default: '1.0.0' },
    profileVersion: { type: Number, required: true, default: 1 },
    score: { type: Number, min: 0, max: 100, required: true },
    confidence: { type: Number, min: 0, max: 1, default: 1 },
    matchedSkills: [{ type: String }],
    missingSkills: [{ type: String }],
    mandatoryFailures: [{ type: String }],
    breakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
    explanation: { type: String, default: '' },
    relevantProjects: [{ type: String }],
    recommendedActions: [{ type: String }],
  },
  { timestamps: true }
);

jobMatchSchema.index({ userId: 1, jobId: 1, algorithmVersion: 1 }, { unique: true });
jobMatchSchema.index({ userId: 1, score: -1 });

export const JobMatch = mongoose.model('JobMatch', jobMatchSchema);
