import { z } from 'zod';
import { UserProfile } from '../../models/UserProfile.js';
import { UserPreferences } from '../../models/UserPreferences.js';
import { Resume } from '../../models/Resume.js';
import { buildMinimizedProfileContext } from '../guardrails/privacyGuard.js';
import { analyzeResumeRecord } from '../../services/resume.service.js';

export const profileTools = [
  {
    name: 'getUserProfile',
    description: 'Get the authenticated user minimized career profile (excludes sensitive IDs).',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['profile:read'],
    timeoutMs: 3000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async (ctx) => {
      const [profile, prefs] = await Promise.all([
        UserProfile.findOne({ userId: ctx.userId }).lean(),
        UserPreferences.findOne({ userId: ctx.userId }).lean(),
      ]);
      if (!profile) return { message: 'Profile not yet configured.' };
      return buildMinimizedProfileContext(profile, prefs || {});
    },
  },
  {
    name: 'getUserPreferences',
    description: 'Get the authenticated user job preferences.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['profile:read'],
    timeoutMs: 3000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async (ctx) => {
      return (await UserPreferences.findOne({ userId: ctx.userId }).lean()) || {};
    },
  },
  {
    name: 'analyzeResume',
    description: 'Analyze a stored resume for skills, missing sections, and suggestions.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['resumes:read'],
    timeoutMs: 10000,
    parameters: {
      type: 'OBJECT',
      properties: { resumeId: { type: 'STRING' } },
    },
    inputSchema: z.object({ resumeId: z.string().optional() }),
    handler: async (ctx, args) => {
      const resume = args.resumeId
        ? await Resume.findOne({ _id: args.resumeId, userId: ctx.userId })
        : await Resume.findOne({ userId: ctx.userId, isDefault: true });
      if (!resume) return { error: 'No resume uploaded yet.' };
      const updated = await analyzeResumeRecord(resume, ctx.userId);
      return {
        resumeId: String(updated._id),
        title: updated.title,
        parsedData: updated.parsedData,
        analysis: updated.analysis,
      };
    },
  },
];
