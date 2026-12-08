import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    technologies: [{ type: String, trim: true }],
    url: { type: String, default: null },
  },
  { _id: false }
);

const internshipSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    durationMonths: { type: Number, default: 0 },
    description: { type: String, default: '' },
  },
  { _id: false }
);

const userProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    fullName: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: null },
    state: { type: String, trim: true, default: 'Gujarat' },
    preferredLanguage: { type: String, enum: ['en', 'gu', 'hi'], default: 'en' },
    phone: { type: String, trim: true, default: null },
    education: {
      highestCompletedQualification: { type: String, default: null },
      currentlyPursuingQualification: { type: String, default: null },
      degree: { type: String, default: null },
      branch: { type: String, default: null },
      university: { type: String, default: null },
      college: { type: String, default: null },
      graduationYear: { type: Number, default: null },
      completionStatus: {
        type: String,
        enum: ['COMPLETED', 'PURSUING', 'DROPPED', 'UNKNOWN'],
        default: 'UNKNOWN',
      },
      percentageOrCgpa: { type: Number, default: null },
      scale: { type: String, enum: ['PERCENTAGE', 'CGPA_10', 'CGPA_4'], default: 'CGPA_10' },
    },
    technical: {
      languages: [{ type: String, trim: true }],
      frameworks: [{ type: String, trim: true }],
      databases: [{ type: String, trim: true }],
      cloud: [{ type: String, trim: true }],
      devops: [{ type: String, trim: true }],
      tools: [{ type: String, trim: true }],
      experienceYears: { type: Number, default: 0 },
      experienceLevel: {
        type: String,
        enum: ['FRESHER', 'INTERN', 'JUNIOR', 'MID', 'SENIOR'],
        default: 'FRESHER',
      },
      projects: [projectSchema],
      internships: [internshipSchema],
      certifications: [{ type: String, trim: true }],
      portfolioUrl: { type: String, default: null },
      githubUrl: { type: String, default: null },
      linkedinUrl: { type: String, default: null },
    },
    governmentEligibility: {
      dateOfBirth: { type: String, default: null }, // ISO YYYY-MM-DD
      domicileState: { type: String, default: 'Gujarat' },
      category: {
        type: String,
        enum: ['GENERAL', 'OBC', 'SEBC', 'SC', 'ST', 'EWS', 'PREFER_NOT_TO_SAY'],
        default: 'PREFER_NOT_TO_SAY',
      },
      pwd: { type: Boolean, default: false },
      exServiceman: { type: Boolean, default: false },
      gender: {
        type: String,
        enum: ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'],
        default: 'PREFER_NOT_TO_SAY',
      },
      heightCm: { type: Number, default: null },
      chestCm: { type: Number, default: null },
      cccCertified: { type: Boolean, default: null },
    },
    onboardingCompleted: { type: Boolean, default: false },
    profileVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const UserProfile = mongoose.model('UserProfile', userProfileSchema);
