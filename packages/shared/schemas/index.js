import { z } from 'zod';
import {
  AGENT_TYPES,
  APPLICATION_STATUSES,
  CHAT_MODES,
  SUPPORTED_LANGUAGES,
} from '../constants/index.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  preferredLanguage: z.enum(SUPPORTED_LANGUAGES).optional().default('en'),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  city: z.string().trim().max(80).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  preferredLanguage: z.enum(SUPPORTED_LANGUAGES).optional(),
  phone: z.string().trim().max(25).optional().nullable(),
  education: z
    .object({
      highestCompletedQualification: z.string().trim().max(100).optional().nullable(),
      currentlyPursuingQualification: z.string().trim().max(100).optional().nullable(),
      degree: z.string().trim().max(100).optional().nullable(),
      branch: z.string().trim().max(100).optional().nullable(),
      university: z.string().trim().max(150).optional().nullable(),
      college: z.string().trim().max(150).optional().nullable(),
      graduationYear: z.number().int().min(1980).max(2035).optional().nullable(),
      completionStatus: z.enum(['COMPLETED', 'PURSUING', 'DROPPED', 'UNKNOWN']).optional(),
      percentageOrCgpa: z.number().min(0).max(100).optional().nullable(),
      scale: z.enum(['PERCENTAGE', 'CGPA_10', 'CGPA_4']).optional(),
    })
    .optional(),
  technical: z
    .object({
      languages: z.array(z.string().trim().max(50)).max(30).optional(),
      frameworks: z.array(z.string().trim().max(50)).max(30).optional(),
      databases: z.array(z.string().trim().max(50)).max(20).optional(),
      cloud: z.array(z.string().trim().max(50)).max(20).optional(),
      devops: z.array(z.string().trim().max(50)).max(20).optional(),
      tools: z.array(z.string().trim().max(50)).max(30).optional(),
      experienceYears: z.number().min(0).max(50).optional(),
      experienceLevel: z.enum(['FRESHER', 'INTERN', 'JUNIOR', 'MID', 'SENIOR']).optional(),
      projects: z
        .array(
          z.object({
            title: z.string().trim().min(1).max(120),
            description: z.string().trim().max(600).optional().default(''),
            technologies: z.array(z.string().trim().max(40)).max(15).optional().default([]),
            url: z.string().trim().max(300).optional().nullable(),
          })
        )
        .max(20)
        .optional(),
      internships: z
        .array(
          z.object({
            company: z.string().trim().min(1).max(120),
            role: z.string().trim().min(1).max(120),
            durationMonths: z.number().min(0).max(120).optional(),
            description: z.string().trim().max(500).optional().default(''),
          })
        )
        .max(15)
        .optional(),
      certifications: z.array(z.string().trim().max(150)).max(25).optional(),
      portfolioUrl: z.string().trim().max(300).optional().nullable(),
      githubUrl: z.string().trim().max(300).optional().nullable(),
      linkedinUrl: z.string().trim().max(300).optional().nullable(),
    })
    .optional(),
  governmentEligibility: z
    .object({
      dateOfBirth: z.string().trim().max(25).optional().nullable(),
      domicileState: z.string().trim().max(80).optional().nullable(),
      category: z.enum(['GENERAL', 'OBC', 'SEBC', 'SC', 'ST', 'EWS', 'PREFER_NOT_TO_SAY']).optional(),
      pwd: z.boolean().optional(),
      exServiceman: z.boolean().optional(),
      gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional(),
      heightCm: z.number().min(100).max(250).optional().nullable(),
      chestCm: z.number().min(50).max(150).optional().nullable(),
      cccCertified: z.boolean().optional().nullable(),
    })
    .optional(),
  onboardingCompleted: z.boolean().optional(),
});

export const preferencesUpdateSchema = z.object({
  preferredRoles: z.array(z.string().trim().max(80)).max(20).optional(),
  preferredCities: z.array(z.string().trim().max(80)).max(20).optional(),
  workModes: z.array(z.enum(['REMOTE', 'ONSITE', 'HYBRID'])).max(3).optional(),
  jobTypes: z.array(z.enum(['INTERNSHIP', 'FULL_TIME', 'PART_TIME', 'CONTRACT'])).max(4).optional(),
  expectedSalaryMinLpa: z.number().min(0).max(200).optional().nullable(),
  willingToRelocate: z.boolean().optional(),
  careerGoals: z.array(z.string().trim().max(120)).max(10).optional(),
  preferredBoards: z.array(z.string().trim().max(80)).max(15).optional(),
  governmentJobCategories: z.array(z.string().trim().max(80)).max(15).optional(),
  followUpDays: z.number().int().min(1).max(60).optional(),
  aiMemoryEnabled: z.boolean().optional(),
  theme: z.enum(['dark', 'light', 'system']).optional(),
});

export const agentConfigSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).optional().default(''),
  type: z.enum(AGENT_TYPES),
  enabled: z.boolean().optional().default(true),
  schedule: z
    .object({
      frequency: z.enum(['DAILY', 'WEEKLY', 'MANUAL']).default('DAILY'),
      preferredTime: z.string().regex(/^\d{2}:\d{2}$/).default('08:00'),
      timezone: z.string().trim().default('Asia/Kolkata'),
    })
    .default({ frequency: 'DAILY', preferredTime: '08:00', timezone: 'Asia/Kolkata' }),
  filters: z
    .object({
      roles: z.array(z.string().trim().max(80)).max(15).optional().default([]),
      skills: z.array(z.string().trim().max(50)).max(25).optional().default([]),
      locations: z.array(z.string().trim().max(80)).max(15).optional().default([]),
      boards: z.array(z.string().trim().max(80)).max(10).optional().default([]),
      maximumExperienceYears: z.number().min(0).max(30).optional().nullable(),
      minimumMatchScore: z.number().min(0).max(100).optional().default(65),
      jobTypes: z.array(z.enum(['INTERNSHIP', 'FULL_TIME', 'PART_TIME', 'CONTRACT'])).optional().default([]),
      includeRemote: z.boolean().optional().default(true),
    })
    .default({}),
  actions: z
    .object({
      saveMatchingJobs: z.boolean().optional().default(true),
      prepareApplicationDrafts: z.boolean().optional().default(false),
      maximumDraftsPerRun: z.number().int().min(0).max(5).optional().default(3),
      sendNotifications: z.boolean().optional().default(true),
      sendEmailsAutomatically: z.literal(false).optional().default(false),
    })
    .default({}),
});

export const chatMessageSchema = z.object({
  content: z.string().trim().min(1).max(8000),
  mode: z.enum(Object.values(CHAT_MODES)).optional().default(CHAT_MODES.AUTO),
  resumeId: z.string().trim().optional().nullable(),
  model: z.string().trim().max(80).optional().nullable(),
  stream: z.boolean().optional().default(false),
});

export const applicationDraftSchema = z.object({
  jobId: z.string().trim().optional().nullable(),
  companyId: z.string().trim().optional().nullable(),
  applicationType: z
    .enum([
      'VERIFIED_VACANCY',
      'COMPANY_OUTREACH',
      'INTERNSHIP',
      'FULL_TIME',
      'FOLLOW_UP',
      'REFERRAL',
    ])
    .default('VERIFIED_VACANCY'),
  recipientEmail: z.string().trim().email().toLowerCase(),
  recipientSource: z
    .enum(['VERIFIED_JOB_POSTING', 'VERIFIED_COMPANY_PAGE', 'USER_PROVIDED'])
    .default('USER_PROVIDED'),
  subject: z.string().trim().min(3).max(200),
  body: z.string().trim().min(20).max(15000),
  resumeId: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(2000).optional().default(''),
});

export const applicationStatusUpdateSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  note: z.string().trim().max(1000).optional().default(''),
  followUpDate: z.string().datetime().optional().nullable(),
  interviewDate: z.string().datetime().optional().nullable(),
});
