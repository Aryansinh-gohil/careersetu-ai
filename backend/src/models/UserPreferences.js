import mongoose from 'mongoose';

const userPreferencesSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    preferredRoles: [{ type: String, trim: true }],
    preferredCities: [{ type: String, trim: true }],
    workModes: [{ type: String, enum: ['REMOTE', 'ONSITE', 'HYBRID'] }],
    jobTypes: [{ type: String, enum: ['INTERNSHIP', 'FULL_TIME', 'PART_TIME', 'CONTRACT'] }],
    expectedSalaryMinLpa: { type: Number, default: null },
    willingToRelocate: { type: Boolean, default: true },
    careerGoals: [{ type: String, trim: true }],
    preferredBoards: [{ type: String, trim: true }],
    governmentJobCategories: [{ type: String, trim: true }],
    followUpDays: { type: Number, default: 7 },
    aiMemoryEnabled: { type: Boolean, default: true },
    theme: { type: String, enum: ['dark', 'light', 'system'], default: 'dark' },
  },
  { timestamps: true }
);

export const UserPreferences = mongoose.model('UserPreferences', userPreferencesSchema);
