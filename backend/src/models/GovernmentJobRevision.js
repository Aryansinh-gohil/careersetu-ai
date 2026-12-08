import mongoose from 'mongoose';

const governmentJobRevisionSchema = new mongoose.Schema(
  {
    governmentJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GovernmentJob',
      required: true,
      index: true,
    },
    revisionNumber: { type: Number, required: true },
    changeType: {
      type: String,
      enum: [
        'CREATED',
        'CORRIGENDUM',
        'DEADLINE_EXTENDED',
        'STAGE_UPDATED',
        'CANCELLED',
        'METADATA_UPDATED',
      ],
      required: true,
    },
    changedFields: [{ type: String }],
    previousValues: { type: mongoose.Schema.Types.Mixed, default: {} },
    newValues: { type: mongoose.Schema.Types.Mixed, default: {} },
    sourceUrl: { type: String, required: true },
    detectedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const GovernmentJobRevision = mongoose.model(
  'GovernmentJobRevision',
  governmentJobRevisionSchema
);
