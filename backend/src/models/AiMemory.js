import mongoose from 'mongoose';

const aiMemorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: [
        'PERSONAL_PROFILE',
        'CAREER_GOALS',
        'TECHNICAL_SKILLS',
        'EMPLOYMENT_PREFERENCES',
        'COMPANY_PREFERENCES',
        'GOVERNMENT_INTERESTS',
        'COMMUNICATION_PREFERENCES',
        'USER_INSTRUCTIONS',
        'CAREER_DECISIONS',
        'LEARNING_GOALS',
        'PROJECT_EXPERIENCE',
        'APPLICATION_PREFERENCES',
      ],
      required: true,
    },
    key: { type: String, required: true, trim: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    source: {
      type: String,
      enum: ['EXPLICIT_USER', 'RESUME_CONFIRMED', 'INFERRED', 'CONVERSATION_SUMMARY'],
      required: true,
    },
    confidence: { type: Number, min: 0, max: 1, default: 1 },
    confirmationStatus: {
      type: String,
      enum: ['CONFIRMED', 'PENDING_REVIEW', 'REJECTED'],
      default: 'CONFIRMED',
    },
    sensitivity: {
      type: String,
      enum: ['PUBLIC_CAREER', 'PERSONAL', 'SENSITIVE_RESTRICTED'],
      default: 'PUBLIC_CAREER',
    },
    reason: { type: String, default: '' },
    lastUsedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

aiMemorySchema.index({ userId: 1, category: 1, confirmationStatus: 1 });
aiMemorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, partialFilterExpression: { expiresAt: { $type: 'date' } } });

export const AiMemory = mongoose.model('AiMemory', aiMemorySchema);
