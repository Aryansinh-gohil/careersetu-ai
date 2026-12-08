import { z } from 'zod';
import { ItJob } from '../../models/ItJob.js';
import { UserProfile } from '../../models/UserProfile.js';
import { UserPreferences } from '../../models/UserPreferences.js';
import { SavedJob } from '../../models/SavedJob.js';
import { evaluateItJobMatch } from '../../modules/matching/matchingEngine.js';
import { runDiscoveryForCategory } from '../../scrapers/discovery.service.js';
import { safeHttpGet } from '../../scrapers/base.adapter.js';
import { env } from '../../config/environment.js';

export const jobTools = [
  {
    name: 'searchITJobs',
    description: 'Search verified private-sector IT vacancies by keyword, city, or employment type.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 5000,
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING' },
        city: { type: 'STRING' },
        employmentType: { type: 'STRING' },
        limit: { type: 'INTEGER' },
      },
    },
    inputSchema: z.object({
      query: z.string().optional(),
      city: z.string().optional(),
      employmentType: z.string().optional(),
      limit: z.number().int().min(1).max(10).optional().default(5),
    }),
    handler: async (ctx, args) => {
      const filter = { availabilityStatus: 'ACTIVE', isDemo: false };
      if (args.city) {
        if (args.city.toLowerCase() === 'remote') {
          filter.$or = [{ workplaceType: 'REMOTE' }, { 'location.city': /remote/i }];
        } else {
          filter['location.city'] = new RegExp(args.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        }
      }
      if (args.employmentType) {
        filter.employmentType = args.employmentType.toUpperCase();
      }
      if (args.query) {
        const rx = new RegExp(args.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$and = [
          {
            $or: [{ title: rx }, { description: rx }, { requiredSkills: rx }, { companyName: rx }],
          },
        ];
      }

      const [jobs, profile, prefs] = await Promise.all([
        ItJob.find(filter).sort({ discoveredAt: -1 }).limit(args.limit).lean(),
        UserProfile.findOne({ userId: ctx.userId }).lean(),
        UserPreferences.findOne({ userId: ctx.userId }).lean(),
      ]);

      return jobs.map((job) => {
        const match = evaluateItJobMatch(job, profile || {}, prefs || {});
        return {
          _id: String(job._id),
          cardType: 'IT_JOB',
          title: job.title,
          companyName: job.companyName,
          location: job.location?.raw || job.location?.city || 'Unspecified',
          employmentType: job.employmentType,
          workplaceType: job.workplaceType,
          requiredSkills: job.requiredSkills,
          matchScore: match.score,
          matchedSkills: match.matchedSkills,
          missingSkills: match.missingSkills,
          mandatoryFailures: match.mandatoryFailures,
          sourceName: job.sourceName,
          sourceUrl: job.sourceUrl,
          officialApplicationUrl: job.officialApplicationUrl,
          verifiedRecruitmentEmail: job.verifiedRecruitmentEmail,
          verificationStatus: job.verificationStatus,
          lastVerifiedAt: job.lastVerifiedAt,
        };
      });
    },
  },
  {
    name: 'getJobDetails',
    description: 'Get full verified details of a specific IT job by ID.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 4000,
    parameters: {
      type: 'OBJECT',
      properties: { jobId: { type: 'STRING' } },
      required: ['jobId'],
    },
    inputSchema: z.object({ jobId: z.string().min(12) }),
    handler: async (_ctx, args) => {
      const job = await ItJob.findById(args.jobId).lean();
      if (!job) return { error: 'IT job not found' };
      return { ...job, _id: String(job._id), cardType: 'IT_JOB' };
    },
  },
  {
    name: 'getJobMatch',
    description: 'Calculate explainable match score between the authenticated user profile and an IT job.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read', 'profile:read'],
    timeoutMs: 4000,
    parameters: {
      type: 'OBJECT',
      properties: { jobId: { type: 'STRING' } },
      required: ['jobId'],
    },
    inputSchema: z.object({ jobId: z.string().min(12) }),
    handler: async (ctx, args) => {
      const [job, profile, prefs] = await Promise.all([
        ItJob.findById(args.jobId).lean(),
        UserProfile.findOne({ userId: ctx.userId }).lean(),
        UserPreferences.findOne({ userId: ctx.userId }).lean(),
      ]);
      if (!job) return { error: 'IT job not found' };
      return {
        jobId: String(job._id),
        title: job.title,
        companyName: job.companyName,
        ...evaluateItJobMatch(job, profile || {}, prefs || {}),
      };
    },
  },
  {
    name: 'getRecommendedJobs',
    description: 'Rank active verified IT jobs by profile match score.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read', 'profile:read'],
    timeoutMs: 5000,
    parameters: {
      type: 'OBJECT',
      properties: { limit: { type: 'INTEGER' } },
    },
    inputSchema: z.object({ limit: z.number().int().min(1).max(10).optional().default(5) }),
    handler: async (ctx, args) => {
      const [jobs, profile, prefs] = await Promise.all([
        ItJob.find({ availabilityStatus: 'ACTIVE', isDemo: false }).sort({ discoveredAt: -1 }).limit(30).lean(),
        UserProfile.findOne({ userId: ctx.userId }).lean(),
        UserPreferences.findOne({ userId: ctx.userId }).lean(),
      ]);
      return jobs
        .map((job) => {
          const match = evaluateItJobMatch(job, profile || {}, prefs || {});
          return {
            _id: String(job._id),
            cardType: 'IT_JOB',
            title: job.title,
            companyName: job.companyName,
            location: job.location?.city || job.location?.raw || 'Unspecified',
            employmentType: job.employmentType,
            requiredSkills: job.requiredSkills,
            matchScore: match.score,
            matchedSkills: match.matchedSkills,
            missingSkills: match.missingSkills,
            sourceUrl: job.sourceUrl,
            verifiedRecruitmentEmail: job.verifiedRecruitmentEmail,
            lastVerifiedAt: job.lastVerifiedAt,
          };
        })
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, args.limit);
    },
  },
  {
    name: 'discoverITJobs',
    description: 'Run live permitted IT source discovery when ENABLE_LIVE_RESEARCH is enabled.',
    riskLevel: 'EXTERNAL_READ',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['research:read'],
    timeoutMs: 15000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async () => {
      if (!env.ENABLE_LIVE_RESEARCH) {
        return {
          executed: false,
          reason: 'Live external research is disabled (ENABLE_LIVE_RESEARCH=false). Using stored database records.',
        };
      }
      const run = await runDiscoveryForCategory('IT', 'AGENT');
      return { executed: true, runId: String(run._id), stats: run.stats, errors: run.errors };
    },
  },
  {
    name: 'verifyJobAvailability',
    description: 'Check whether an IT job official URL still responds cleanly.',
    riskLevel: 'EXTERNAL_READ',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 8000,
    parameters: {
      type: 'OBJECT',
      properties: { jobId: { type: 'STRING' } },
      required: ['jobId'],
    },
    inputSchema: z.object({ jobId: z.string().min(12) }),
    handler: async (_ctx, args) => {
      const job = await ItJob.findById(args.jobId);
      if (!job) return { error: 'Job not found' };
      const targetUrl = job.officialApplicationUrl || job.sourceUrl;
      try {
        const res = await safeHttpGet(targetUrl, { responseType: 'text' });
        job.lastVerifiedAt = new Date();
        job.availabilityStatus = res.status >= 200 && res.status < 400 ? 'ACTIVE' : 'NEEDS_VERIFICATION';
        await job.save();
        return { jobId: String(job._id), availabilityStatus: job.availabilityStatus, verifiedAt: job.lastVerifiedAt };
      } catch (err) {
        // Never classify transient network failure as confirmed job closure
        return {
          jobId: String(job._id),
          availabilityStatus: job.availabilityStatus,
          verificationWarning: `Temporary verification check failed: ${err.message}`,
        };
      }
    },
  },
  {
    name: 'saveJob',
    description: 'Save an IT or Government job for the authenticated user.',
    riskLevel: 'INTERNAL_WRITE',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 4000,
    parameters: {
      type: 'OBJECT',
      properties: {
        jobId: { type: 'STRING' },
        jobKind: { type: 'STRING' },
      },
      required: ['jobId', 'jobKind'],
    },
    inputSchema: z.object({
      jobId: z.string().min(12),
      jobKind: z.enum(['IT', 'GOVERNMENT']),
    }),
    handler: async (ctx, args) => {
      const saved = await SavedJob.findOneAndUpdate(
        { userId: ctx.userId, jobKind: args.jobKind, jobId: args.jobId },
        { userId: ctx.userId, jobKind: args.jobKind, jobId: args.jobId },
        { upsert: true, new: true }
      );
      return { saved: true, id: String(saved._id) };
    },
  },
];
