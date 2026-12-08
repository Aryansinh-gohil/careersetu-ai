import mongoose from 'mongoose';

const careerPlanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetRole: { type: String, required: true, trim: true },
    weeklyHours: { type: Number, default: 10 },
    weeks: [
      {
        weekNumber: Number,
        title: String,
        topics: [String],
        completed: { type: Boolean, default: false },
      },
    ],
    sourceNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

const skillInsightSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetRole: { type: String, required: true, trim: true },
    sampleSize: { type: Number, required: true },
    sourceCoverage: { type: String, required: true },
    analyzedAt: { type: Date, default: Date.now },
    skills: [
      {
        skill: String,
        jobsRequiring: Number,
        percentage: Number,
        userHasSkill: Boolean,
        priority: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'] },
      },
    ],
  },
  { timestamps: true }
);

export const CareerPlan = mongoose.model('CareerPlan', careerPlanSchema);
export const SkillInsight = mongoose.model('SkillInsight', skillInsightSchema);
