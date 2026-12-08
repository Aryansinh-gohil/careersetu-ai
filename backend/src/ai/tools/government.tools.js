import { z } from 'zod';
import { GovernmentJob } from '../../models/GovernmentJob.js';
import { GovernmentJobRevision } from '../../models/GovernmentJobRevision.js';
import { RecruitmentEvent } from '../../models/RecruitmentEvent.js';
import { UserProfile } from '../../models/UserProfile.js';
import { evaluateGovernmentEligibility } from '../../modules/eligibility/eligibilityEngine.js';
import { runDiscoveryForCategory } from '../../scrapers/discovery.service.js';
import { env } from '../../config/environment.js';

export const governmentTools = [
  {
    name: 'searchGovernmentJobs',
    description: 'Search verified Indian and Gujarat government recruitment notices.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 5000,
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING' },
        board: { type: 'STRING' },
        limit: { type: 'INTEGER' },
      },
    },
    inputSchema: z.object({
      query: z.string().optional(),
      board: z.string().optional(),
      limit: z.number().int().min(1).max(10).optional().default(5),
    }),
    handler: async (ctx, args) => {
      const filter = { isDemo: false };
      if (args.board) {
        filter.recruitmentBoard = new RegExp(args.board.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      }
      if (args.query) {
        const rx = new RegExp(args.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ title: rx }, { department: rx }, { recruitmentBoard: rx }, { advertisementNumber: rx }];
      }

      const [jobs, profile] = await Promise.all([
        GovernmentJob.find(filter).sort({ updatedAt: -1 }).limit(args.limit).lean(),
        UserProfile.findOne({ userId: ctx.userId }).lean(),
      ]);

      return jobs.map((job) => {
        const elig = evaluateGovernmentEligibility(job, profile || {});
        return {
          _id: String(job._id),
          cardType: 'GOVT_JOB',
          title: job.title,
          recruitmentBoard: job.recruitmentBoard,
          advertisementNumber: job.advertisementNumber,
          applicationStatus: job.applicationStatus,
          recruitmentStage: job.recruitmentStage,
          applicationEndDate: job.importantDates?.applicationEndDate || null,
          eligibilityStatus: elig.status,
          missingInformation: elig.missingInformation,
          officialSourceUrl: job.officialSourceUrl,
          officialNotificationUrl: job.officialNotificationUrl,
          verificationStatus: job.verificationStatus,
          lastVerifiedAt: job.lastVerifiedAt,
        };
      });
    },
  },
  {
    name: 'getGovernmentJobDetails',
    description: 'Get full official details and source evidence for a government recruitment notice.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 4000,
    parameters: {
      type: 'OBJECT',
      properties: { governmentJobId: { type: 'STRING' } },
      required: ['governmentJobId'],
    },
    inputSchema: z.object({ governmentJobId: z.string().min(12) }),
    handler: async (_ctx, args) => {
      const job = await GovernmentJob.findById(args.governmentJobId).lean();
      if (!job) return { error: 'Government recruitment not found' };
      return { ...job, _id: String(job._id), cardType: 'GOVT_JOB' };
    },
  },
  {
    name: 'checkGovernmentEligibility',
    description: 'Deterministically evaluate user eligibility for a specific government recruitment ID.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read', 'profile:read'],
    timeoutMs: 4000,
    parameters: {
      type: 'OBJECT',
      properties: { governmentJobId: { type: 'STRING' } },
      required: ['governmentJobId'],
    },
    inputSchema: z.object({ governmentJobId: z.string().min(12) }),
    handler: async (ctx, args) => {
      const [job, profile] = await Promise.all([
        GovernmentJob.findById(args.governmentJobId).lean(),
        UserProfile.findOne({ userId: ctx.userId }).lean(),
      ]);
      if (!job) return { error: 'Government recruitment not found' };
      return {
        governmentJobId: String(job._id),
        title: job.title,
        advertisementNumber: job.advertisementNumber,
        officialSourceUrl: job.officialSourceUrl,
        ...evaluateGovernmentEligibility(job, profile || {}),
      };
    },
  },
  {
    name: 'discoverGovernmentJobs',
    description: 'Run live official government portal discovery when ENABLE_LIVE_RESEARCH is enabled.',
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
          reason: 'Live external research is disabled (ENABLE_LIVE_RESEARCH=false). Using stored official records.',
        };
      }
      const run = await runDiscoveryForCategory('GOVERNMENT', 'AGENT');
      return { executed: true, runId: String(run._id), stats: run.stats, errors: run.errors };
    },
  },
  {
    name: 'findRecruitmentRevisions',
    description: 'Retrieve official corrigenda, deadline extensions, and revision history for a government job.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 4000,
    parameters: {
      type: 'OBJECT',
      properties: { governmentJobId: { type: 'STRING' } },
      required: ['governmentJobId'],
    },
    inputSchema: z.object({ governmentJobId: z.string().min(12) }),
    handler: async (_ctx, args) => {
      return GovernmentJobRevision.find({ governmentJobId: args.governmentJobId })
        .sort({ revisionNumber: -1 })
        .lean();
    },
  },
  {
    name: 'getRecruitmentEvents',
    description: 'Get recent official recruitment lifecycle events (admit cards, exams, corrigenda).',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 4000,
    parameters: { type: 'OBJECT', properties: {} },
    inputSchema: z.object({}),
    handler: async () => {
      return RecruitmentEvent.find({ isDemo: false }).sort({ createdAt: -1 }).limit(10).lean();
    },
  },
  {
    name: 'verifyOfficialSource',
    description: 'Verify whether a government recruitment notice originates from an official .gov.in/.nic.in domain.',
    riskLevel: 'READ_ONLY',
    requiresAuthentication: true,
    requiresApproval: false,
    requiredPermissions: ['jobs:read'],
    timeoutMs: 2000,
    parameters: {
      type: 'OBJECT',
      properties: { url: { type: 'STRING' } },
      required: ['url'],
    },
    inputSchema: z.object({ url: z.string().url() }),
    handler: async (_ctx, args) => {
      const host = new URL(args.url).hostname.toLowerCase();
      const isOfficial = host.endsWith('.gov.in') || host.endsWith('.nic.in') || host.endsWith('.gujarat.gov.in');
      return {
        url: args.url,
        hostname: host,
        official: isOfficial,
        status: isOfficial ? 'VERIFIED' : 'THIRD_PARTY_SOURCE',
      };
    },
  },
];
