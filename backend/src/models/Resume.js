import mongoose from 'mongoose';

const resumeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, default: 'General Software Engineer Resume' },
    fileName: { type: String, required: true },
    mimeType: { type: String, default: 'application/pdf' },
    fileSizeBytes: { type: Number, required: true },
    fileBufferBase64: { type: String, select: false, default: null }, // bounded < 2MB personal-use fallback when no external object store is configured
    storageProvider: { type: String, default: 'mongodb_bounded' },
    externalFileUrl: { type: String, default: null },
    extractedText: { type: String, default: '' },
    redactedText: { type: String, default: '' },
    parsedData: {
      skills: [{ type: String }],
      education: [{ type: String }],
      projects: [{ type: String }],
      experience: [{ type: String }],
      certifications: [{ type: String }],
      missingSections: [{ type: String }],
    },
    analysis: {
      summary: { type: String, default: '' },
      suggestions: [{ type: String }],
      analyzedAt: { type: Date, default: null },
    },
    contentHash: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Resume = mongoose.model('Resume', resumeSchema);
