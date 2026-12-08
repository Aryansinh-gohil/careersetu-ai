import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    canonicalDomain: { type: String, default: null, lowercase: true, trim: true },
    officialWebsite: { type: String, default: null },
    careerPageUrl: { type: String, default: null },
    publicRecruitmentEmail: { type: String, default: null, lowercase: true, trim: true },
    recruitmentEmailSource: { type: String, default: null },
    industry: { type: String, default: 'Information Technology' },
    description: { type: String, default: '' },
    companySize: { type: String, default: null },
    gujaratLocations: [{ type: String, trim: true }],
    technologies: [{ type: String, trim: true }],
    socialLinks: {
      linkedin: { type: String, default: null },
      github: { type: String, default: null },
    },
    atsProvider: { type: String, default: null },
    atsBoardToken: { type: String, default: null },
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
    hiringStatus: {
      type: String,
      enum: [
        'VERIFIED_HIRING',
        'NO_ACTIVE_LISTINGS_FOUND',
        'HIRING_STATUS_UNKNOWN',
        'SOURCE_UNAVAILABLE',
        'MONITORING_DISABLED',
      ],
      default: 'HIRING_STATUS_UNKNOWN',
    },
    careerPageContentHash: { type: String, default: null },
    careerPageEtag: { type: String, default: null },
    careerPageLastModified: { type: String, default: null },
    lastCheckedAt: { type: Date, default: null },
    sourceEvidence: [{ type: mongoose.Schema.Types.Mixed }],
    submittedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

companySchema.index(
  { canonicalDomain: 1 },
  { unique: true, partialFilterExpression: { canonicalDomain: { $type: 'string', $gt: '' } } }
);
companySchema.index({ gujaratLocations: 1, hiringStatus: 1 });

export const Company = mongoose.model('Company', companySchema);
