import express from 'express';
import { z } from 'zod';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js';
import { JobSource } from '../models/JobSource.js';
import { ScheduledTask, DiscoveryRun } from '../models/ScheduledTask.js';
import { AgentRun } from '../models/AgentConfig.js';
import { AiUsage } from '../models/AiTelemetry.js';
import { AuditLog, FeatureFlag } from '../models/AuditLog.js';
import { runDiscoveryForCategory } from '../scrapers/discovery.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError } from '../utils/errors.js';
import { validateExternalUrl } from '../utils/ssrfGuard.js';

const router = express.Router();

router.get('/openapi.json', (_req, res) => {
  res.json({
    openapi: '3.0.3',
    info: {
      title: 'CareerSetu AI 2.0 API',
      version: '2.0.0',
      description: 'AI-First Career Operating System & Agentic Skills REST API',
    },
    servers: [{ url: '/api/v1' }],
    paths: {
      '/auth/register': { post: { summary: 'Register user account' } },
      '/auth/login': { post: { summary: 'Login and issue JWT + refresh cookie' } },
      '/auth/refresh': { post: { summary: 'Rotate refresh token' } },
      '/auth/me': { get: { summary: 'Get authenticated user & profile' } },
      '/profile': { get: { summary: 'Get profile' }, patch: { summary: 'Update profile' } },
      '/chat/conversations': { get: { summary: 'List conversations' }, post: { summary: 'Create conversation' } },
      '/chat/conversations/{id}/messages': { post: { summary: 'Run agentic orchestrator on user message' } },
      '/skills': { get: { summary: 'List safe Level 1 agent skill metadata' } },
      '/workflows/{id}': { get: { summary: 'Inspect persistent workflow run & steps' } },
      '/memory': { get: { summary: 'List AI memories' }, post: { summary: 'Create AI memory' }, delete: { summary: 'Clear AI memories' } },
      '/agents': { get: { summary: 'List personal AI agents' }, post: { summary: 'Create recurring AI agent' } },
      '/jobs/it': { get: { summary: 'Search verified IT jobs with match scores' } },
      '/jobs/government': { get: { summary: 'Search government notices with deterministic eligibility' } },
      '/companies': { get: { summary: 'List companies & hiring radar statuses' } },
      '/applications/draft': { post: { summary: 'Prepare application draft awaiting approval' } },
      '/applications/{id}/approve': { post: { summary: 'Approve exact draftHash for sending' } },
      '/applications/{id}/send': { post: { summary: 'Send approved email via Gmail API' } },
      '/approvals': { get: { summary: 'List pending approval requests' } },
      '/resumes': { get: { summary: 'List resumes' }, post: { summary: 'Upload PDF resume' } },
      '/dashboard/summary': { get: { summary: 'Database-backed dashboard metrics' } },
      '/dashboard/briefing': { get: { summary: 'Personalized daily career briefing' } },
      '/notifications': { get: { summary: 'List user notifications' } },
      '/calendar/events': { get: { summary: 'List career calendar events' }, post: { summary: 'Create calendar event' } },
      '/admin/sources': { get: { summary: 'Admin source registry & health' } },
    },
  });
});

router.use('/admin', requireAuth, requireAdmin);

router.get('/admin/sources', async (_req, res, next) => {
  try {
    const sources = await JobSource.find({}).sort({ category: 1, name: 1 }).lean();
    return sendSuccess(res, { sources });
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/sources', async (req, res, next) => {
  try {
    const schema = z.object({
      sourceId: z.string().trim().min(2).max(80),
      name: z.string().trim().min(2).max(120),
      category: z.enum(['IT', 'GOVERNMENT', 'COMPANY']),
      adapterType: z.enum(['GREENHOUSE', 'LEVER', 'REMOTIVE', 'OJAS_GUJARAT', 'GPSC_GUJARAT', 'CAREER_PAGE']),
      baseUrl: z.string().url(),
      config: z.record(z.any()).optional().default({}),
      officialStatus: z.enum(['OFFICIAL_GOVT', 'EMPLOYER_ATS', 'PUBLIC_AGGREGATOR']).optional().default('EMPLOYER_ATS'),
    });
    const parsed = schema.parse(req.body);
    await validateExternalUrl(parsed.baseUrl, { skipDnsLookup: true });
    const source = await JobSource.create(parsed);
    await AuditLog.create({
      userId: req.user.id,
      actorRole: 'admin',
      action: 'ADMIN_SOURCE_CREATED',
      resourceType: 'JobSource',
      resourceId: source.sourceId,
    });
    return sendSuccess(res, { source }, 'Source registered', 201);
  } catch (err) {
    return next(err);
  }
});

router.patch('/admin/sources/:sourceId', async (req, res, next) => {
  try {
    const schema = z.object({
      enabled: z.boolean().optional(),
      healthStatus: z
        .enum(['HEALTHY', 'DEGRADED', 'FAILED', 'RATE_LIMITED', 'BLOCKED', 'MANUAL_REVIEW_REQUIRED', 'DISABLED'])
        .optional(),
    });
    const parsed = schema.parse(req.body);
    const source = await JobSource.findOneAndUpdate(
      { sourceId: req.params.sourceId },
      { $set: parsed },
      { new: true }
    );
    if (!source) throw new NotFoundError('Job source not found');
    await AuditLog.create({
      userId: req.user.id,
      actorRole: 'admin',
      action: 'ADMIN_SOURCE_UPDATED',
      resourceType: 'JobSource',
      resourceId: source.sourceId,
      metadata: parsed,
    });
    return sendSuccess(res, { source });
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/discovery/trigger', async (req, res, next) => {
  try {
    const category = ['IT', 'GOVERNMENT', 'COMPANY', 'ALL'].includes(req.body?.category)
      ? req.body.category
      : 'ALL';
    const run = await runDiscoveryForCategory(category, 'ADMIN');
    await AuditLog.create({
      userId: req.user.id,
      actorRole: 'admin',
      action: 'ADMIN_DISCOVERY_TRIGGERED',
      resourceType: 'DiscoveryRun',
      resourceId: String(run._id),
    });
    return sendSuccess(res, { run });
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/tasks', async (_req, res, next) => {
  try {
    const tasks = await ScheduledTask.find({}).sort({ createdAt: -1 }).limit(50).lean();
    return sendSuccess(res, { tasks });
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/ai-usage', async (_req, res, next) => {
  try {
    const [recent, summary] = await Promise.all([
      AiUsage.find({}).sort({ createdAt: -1 }).limit(50).lean(),
      AiUsage.aggregate([
        {
          $group: {
            _id: '$dateKey',
            requests: { $sum: 1 },
            cacheHits: { $sum: { $cond: ['$cacheHit', 1, 0] } },
            totalTokens: { $sum: '$totalTokens' },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: 14 },
      ]),
    ]);
    return sendSuccess(res, { recent, dailySummary: summary });
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/audit-logs', async (_req, res, next) => {
  try {
    const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(100).lean();
    return sendSuccess(res, { logs });
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/feature-flags', async (_req, res, next) => {
  try {
    const flags = await FeatureFlag.find({}).sort({ key: 1 }).lean();
    return sendSuccess(res, { flags });
  } catch (err) {
    return next(err);
  }
});

router.patch('/admin/feature-flags/:key', async (req, res, next) => {
  try {
    const schema = z.object({ enabled: z.boolean(), description: z.string().optional() });
    const parsed = schema.parse(req.body);
    const flag = await FeatureFlag.findOneAndUpdate(
      { key: req.params.key },
      { $set: { ...parsed, updatedBy: req.user.id } },
      { upsert: true, new: true }
    );
    await AuditLog.create({
      userId: req.user.id,
      actorRole: 'admin',
      action: 'ADMIN_FEATURE_FLAG_UPDATED',
      resourceType: 'FeatureFlag',
      resourceId: req.params.key,
      metadata: parsed,
    });
    return sendSuccess(res, { flag });
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/metrics', async (_req, res, next) => {
  try {
    const [sources, discoveryRuns, failedAgentRuns, deadLetterTasks] = await Promise.all([
      JobSource.find({}).select('sourceId name category healthStatus consecutiveFailures lastError').lean(),
      DiscoveryRun.find({}).sort({ startedAt: -1 }).limit(15).lean(),
      AgentRun.find({ status: 'FAILED' }).sort({ startedAt: -1 }).limit(15).lean(),
      ScheduledTask.countDocuments({ status: 'DEAD_LETTER' }),
    ]);
    return sendSuccess(res, { sources, discoveryRuns, failedAgentRuns, deadLetterTasks });
  } catch (err) {
    return next(err);
  }
});

export default router;
