import mongoose from 'mongoose';

const itJobSchema = new mongoose.Schema(
  {
    sourceId: { type: String, required: true, trim: true },
    sourceName: { type: String, required: true, trim: true },
    sourceType: {
      type: String,
      enum: ['PUBLIC_ATS', 'PUBLIC_FEED', 'OFFICIAL_CAREER_PAGE', 'USER_SUBMITTED', 'DEMO'],
      default: 'PUBLIC_ATS',
    },
    externalVacancyId: { type: String, required: true, trim: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null, index: true },
    companyName: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    requiredSkills: [{ type: String, trim: true }],
    preferredSkills: [{ type: String, trim: true }],
    experienceMinYears: { type: Number, default: null },
    experienceMaxYears: { type: Number, default: null },
    educationRequirements: [{ type: String, trim: true }],
    employmentType: {
      type: String,
      enum: ['INTERNSHIP', 'FULL_TIME', 'PART_TIME', 'CONTRACT', 'UNKNOWN'],
      default: 'FULL_TIME',
    },
    workplaceType: {
      type: String,
      enum: ['REMOTE', 'ONSITE', 'HYBRID', 'UNKNOWN'],
      default: 'UNKNOWN',
    },
    location: {
      city: { type: String, default: null },
      state: { type: String, default: null },
      country: { type: String, default: 'India' },
      raw: { type: String, default: '' },
    },
    salary: {
      min: { type: Number, default: null },
      max: { type: Number, default: null },
      currency: { type: String, default: 'INR' },
      period: { type: String, default: null },
      raw: { type: String, default: null },
    },
    postedAt: { type: Date, default: null },
    discoveredAt: { type: Date, default: Date.now },
    applicationDeadline: { type: Date, default: null },
    officialApplicationUrl: { type: String, default: null },
    verifiedRecruitmentEmail: { type: String, default: null },
    sourceUrl: { type: String, required: true },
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
      default: 'EMPLOYER_SOURCE_VERIFIED',
    },
    availabilityStatus: {
      type: String,
      enum: ['ACTIVE', 'CLOSED', 'EXPIRED', 'UNKNOWN', 'NEEDS_VERIFICATION'],
      default: 'ACTIVE',
    },
    lastVerifiedAt: { type: Date, default: Date.now },
    contentHash: { type: String, required: true },
    sourceEvidence: [{ type: mongoose.Schema.Types.Mixed }],
    revisionHistory: [{ type: mongoose.Schema.Types.Mixed }],
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

itJobSchema.index({ sourceId: 1, externalVacancyId: 1 }, { unique: true });
itJobSchema.index({ 'location.city': 1, availabilityStatus: 1 });
itJobSchema.index({ requiredSkills: 1 });
itJobSchema.index({ title: 'text', companyName: 'text', description: 'text' });

export const ItJob = mongoose.model('ItJob', itJobSchema);
