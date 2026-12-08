import mongoose from 'mongoose';

const companyWatchlistSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    alertsEnabled: { type: Boolean, default: true },
    preferredRoles: [{ type: String, trim: true }],
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

companyWatchlistSchema.index({ userId: 1, companyId: 1 }, { unique: true });

const recruitmentWatchlistSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    governmentJobId: { type: mongoose.Schema.Types.ObjectId, ref: 'GovernmentJob', required: true },
    alertsEnabled: { type: Boolean, default: true },
    lastNotifiedStage: { type: String, default: null },
  },
  { timestamps: true }
);

recruitmentWatchlistSchema.index({ userId: 1, governmentJobId: 1 }, { unique: true });

const savedSearchSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ['IT', 'GOVERNMENT'], required: true },
    filters: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const CompanyWatchlist = mongoose.model('CompanyWatchlist', companyWatchlistSchema);
export const RecruitmentWatchlist = mongoose.model('RecruitmentWatchlist', recruitmentWatchlistSchema);
export const SavedSearch = mongoose.model('SavedSearch', savedSearchSchema);
