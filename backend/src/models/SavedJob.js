import mongoose from 'mongoose';

const savedJobSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    jobKind: { type: String, enum: ['IT', 'GOVERNMENT'], required: true },
    jobId: { type: mongoose.Schema.Types.ObjectId, required: true },
    collectionName: { type: String, default: 'Saved Opportunities', trim: true },
    notes: { type: String, default: '' },
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true }
);

savedJobSchema.index({ userId: 1, jobKind: 1, jobId: 1 }, { unique: true });

export const SavedJob = mongoose.model('SavedJob', savedJobSchema);
