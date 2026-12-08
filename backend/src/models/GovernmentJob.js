import mongoose from 'mongoose';

const sourceEvidenceSchema = new mongoose.Schema(
  {
    field: { type: String, default: 'general' },
    sourceUrl: { type: String, required: true },
    documentPage: { type: Number, default: null },
    excerpt: { type: String, default: '' },
    extractionMethod: { type: String, default: 'HTML_PARSER' },
    confidence: { type: Number, min: 0, max: 1, default: 1 },
    verifiedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const governmentJobSchema = new mongoose.Schema(
  {
    sourceId: { type: String, required: true, trim: true },
    sourceName: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    department: { type: String, default: null },
    recruitmentBoard: { type: String, required: true, trim: true },
    advertisementNumber: { type: String, required: true, trim: true },
    postIdentifier: { type: String, required: true, trim: true },
    category: { type: String, default: null },
    location: {
      state: { type: String, default: 'Gujarat' },
      districts: [{ type: String }],
    },
    vacancies: {
      total: { type: Number, default: null },
      categoryWise: [{ type: mongoose.Schema.Types.Mixed }],
    },
    educationCriteria: {
      minimumQualification: { type: String, default: null },
      qualificationTier: { type: Number, default: null }, // e.g., 10=SSC, 12=HSC, 14=Diploma, 16=Graduate, 18=PostGrad
      requiredDegrees: [{ type: String }],
      requiredBranches: [{ type: String }],
      alternativeQualifications: [{ type: mongoose.Schema.Types.Mixed }],
      minimumPercentage: { type: Number, default: null },
      requiredCertificates: [{ type: String }],
      requiresCompletedQualification: { type: Boolean, default: true },
      qualificationCutoffDate: { type: String, default: null },
    },
    ageCriteria: {
      minimumAge: { type: Number, default: null },
      maximumAge: { type: Number, default: null },
      cutoffDate: { type: String, default: null }, // YYYY-MM-DD
      relaxationRules: [
        {
          category: String,
          years: Number,
          gender: String,
          pwd: Boolean,
          exServiceman: Boolean,
        },
      ],
    },
    experienceCriteria: {
      minimumYears: { type: Number, default: null },
      description: { type: String, default: null },
    },
    physicalCriteria: {
      required: { type: Boolean, default: null },
      rules: [{ type: mongoose.Schema.Types.Mixed }],
    },
    domicileRequiredState: { type: String, default: null },
    salary: {
      minimum: { type: Number, default: null },
      maximum: { type: Number, default: null },
      payLevel: { type: String, default: null },
      description: { type: String, default: null },
    },
    applicationFee: {
      general: { type: Number, default: null },
      categoryWise: [{ type: mongoose.Schema.Types.Mixed }],
    },
    importantDates: {
      notificationDate: { type: String, default: null },
      applicationStartDate: { type: String, default: null },
      applicationEndDate: { type: String, default: null },
      applicationEndTimestamp: { type: Date, default: null },
      feePaymentDeadline: { type: String, default: null },
      correctionWindowEnd: { type: String, default: null },
      examDate: { type: String, default: null },
    },
    selectionProcess: [{ type: String }],
    syllabusUrl: { type: String, default: null },
    officialNotificationUrl: { type: String, default: null },
    officialApplicationUrl: { type: String, default: null },
    officialSourceUrl: { type: String, required: true },
    language: { type: String, enum: ['en', 'gu', 'hi', 'bilingual'], default: 'en' },
    verificationStatus: {
      type: String,
      enum: [
        'OFFICIAL_SOURCE_VERIFIED',
        'EMPLOYER_SOURCE_VERIFIED',
        'THIRD_PARTY_SOURCE',
        'UNVERIFIED',
        'STALE',
        'NEEDS_REVIEW',
        'SOURCE_UNAVAILABLE',
      ],
      default: 'UNVERIFIED',
    },
    applicationStatus: {
      type: String,
      enum: ['UPCOMING', 'OPEN', 'CLOSING_SOON', 'CLOSED', 'EXTENDED', 'CANCELLED', 'UNKNOWN'],
      default: 'UNKNOWN',
    },
    recruitmentStage: {
      type: String,
      enum: [
        'NOTIFICATION_PUBLISHED',
        'APPLICATION_UPCOMING',
        'APPLICATION_OPEN',
        'APPLICATION_CLOSING_SOON',
        'APPLICATION_CLOSED',
        'APPLICATION_EXTENDED',
        'APPLICATION_CORRECTION_WINDOW',
        'ADMIT_CARD_RELEASED',
        'EXAM_SCHEDULED',
        'PHYSICAL_TEST_SCHEDULED',
        'EXAM_COMPLETED',
        'ANSWER_KEY_RELEASED',
        'OBJECTION_WINDOW_OPEN',
        'RESULT_PUBLISHED',
        'MERIT_LIST_PUBLISHED',
        'DOCUMENT_VERIFICATION',
        'FINAL_SELECTION',
        'RECRUITMENT_CANCELLED',
        'UNKNOWN',
      ],
      default: 'NOTIFICATION_PUBLISHED',
    },
    manualVerificationRequired: { type: Boolean, default: false },
    contentHash: { type: String, required: true },
    lastVerifiedAt: { type: Date, default: Date.now },
    sourceEvidence: [sourceEvidenceSchema],
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

governmentJobSchema.index(
  { recruitmentBoard: 1, advertisementNumber: 1, postIdentifier: 1 },
  { unique: true }
);
governmentJobSchema.index({ 'importantDates.applicationEndTimestamp': 1 });
governmentJobSchema.index({ recruitmentStage: 1, applicationStatus: 1 });

export const GovernmentJob = mongoose.model('GovernmentJob', governmentJobSchema);
