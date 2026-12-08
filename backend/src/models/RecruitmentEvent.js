import mongoose from 'mongoose';

const recruitmentEventSchema = new mongoose.Schema(
  {
    governmentJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GovernmentJob',
      required: true,
      index: true,
    },
    advertisementNumber: { type: String, required: true, index: true },
    eventType: {
      type: String,
      enum: [
        'NOTIFICATION_PUBLISHED',
        'DEADLINE_EXTENDED',
        'CORRIGENDUM',
        'CORRECTION_WINDOW',
        'ADMIT_CARD_RELEASED',
        'EXAM_SCHEDULED',
        'PHYSICAL_TEST_SCHEDULED',
        'ANSWER_KEY_RELEASED',
        'RESULT_PUBLISHED',
        'MERIT_LIST_PUBLISHED',
        'DOCUMENT_VERIFICATION',
        'FINAL_SELECTION',
        'RECRUITMENT_CANCELLED',
      ],
      required: true,
    },
    eventTitle: { type: String, required: true },
    publicationDate: { type: String, default: null },
    eventDate: { type: String, default: null },
    officialSourceUrl: { type: String, required: true },
    officialDocumentUrl: { type: String, default: null },
    supportingEvidence: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['OFFICIAL_SOURCE_VERIFIED', 'UNVERIFIED', 'NEEDS_REVIEW'],
      default: 'OFFICIAL_SOURCE_VERIFIED',
    },
    lastCheckedAt: { type: Date, default: Date.now },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const RecruitmentEvent = mongoose.model('RecruitmentEvent', recruitmentEventSchema);
