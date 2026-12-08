import express from 'express';
import { agentConfigSchema } from '@careersetu/shared';
import { requireAuth } from '../middleware/auth.middleware.js';
import { AgentConfig, AgentRun } from '../models/AgentConfig.js';
import { executeAgentRun } from '../agents/agentRunner.service.js';
import { computeNextRunAt } from '../scheduler/scheduleUtils.js';
import { getIstDateKey } from '../utils/dateEngine.js';
import { env } from '../config/environment.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError, RateLimitError } from '../utils/errors.js';

const router = express.Router();
router.use('/agents', requireAuth);

router.get('/agents', async (req, res, next) => {
  try {
    const agents = await AgentConfig.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, { agents });
  } catch (err) {
    return next(err);
  }
});

router.post('/agents', async (req, res, next) => {
  try {
    const parsed = agentConfigSchema.parse(req.body);
    const agent = await AgentConfig.create({
      userId: req.user.id,
      name: parsed.name,
      description: parsed.description,
      type: parsed.type,
      status: parsed.enabled ? 'ACTIVE' : 'PAUSED',
      enabled: parsed.enabled,
      schedule: {
        ...parsed.schedule,
        nextRunAt: parsed.enabled ? computeNextRunAt(parsed.schedule.frequency) : null,
      },
      filters: parsed.filters,
      actions: {
        ...parsed.actions,
        sendEmailsAutomatically: false, // Hard safety boundary
      },
    });
    return sendSuccess(res, { agent }, 'AI monitoring agent created', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/agents/:id', async (req, res, next) => {
  try {
    const agent = await AgentConfig.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!agent) throw new NotFoundError('Agent not found');
    const recentRuns = await AgentRun.find({ agentId: agent._id, userId: req.user.id })
      .sort({ startedAt: -1 })
      .limit(10)
      .lean();
    return sendSuccess(res, { agent, recentRuns });
  } catch (err) {
    return next(err);
  }
});

router.patch('/agents/:id', async (req, res, next) => {
  try {
    const partialSchema = agentConfigSchema.partial();
    const parsed = partialSchema.parse(req.body);
    const agent = await AgentConfig.findOne({ _id: req.params.id, userId: req.user.id });
    if (!agent) throw new NotFoundError('Agent not found');

    if (parsed.name !== undefined) agent.name = parsed.name;
    if (parsed.description !== undefined) agent.description = parsed.description;
    if (parsed.type !== undefined) agent.type = parsed.type;
    if (parsed.enabled !== undefined) {
      agent.enabled = parsed.enabled;
      agent.status = parsed.enabled ? 'ACTIVE' : 'PAUSED';
    }
    if (parsed.schedule) {
      agent.schedule = {
        ...(agent.schedule?.toObject?.() || agent.schedule),
        ...parsed.schedule,
        nextRunAt: agent.enabled
          ? computeNextRunAt(parsed.schedule.frequency || agent.schedule?.frequency)
          : null,
      };
    }
    if (parsed.filters) {
      agent.filters = { ...(agent.filters?.toObject?.() || agent.filters), ...parsed.filters };
    }
    if (parsed.actions) {
      agent.actions = {
        ...(agent.actions?.toObject?.() || agent.actions),
        ...parsed.actions,
        sendEmailsAutomatically: false,
      };
    }

    await agent.save();
    return sendSuccess(res, { agent }, 'Agent configuration updated');
  } catch (err) {
    return next(err);
  }
});

router.delete('/agents/:id', async (req, res, next) => {
  try {
    const deleted = await AgentConfig.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) throw new NotFoundError('Agent not found');
    await AgentRun.deleteMany({ agentId: deleted._id, userId: req.user.id });
    return sendSuccess(res, {}, 'Agent deleted');
  } catch (err) {
    return next(err);
  }
});

router.post('/agents/:id/duplicate', async (req, res, next) => {
  try {
    const source = await AgentConfig.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!source) throw new NotFoundError('Agent not found');
    const copy = await AgentConfig.create({
      userId: req.user.id,
      name: `${source.name} (Copy)`,
      description: source.description,
      type: source.type,
      status: 'PAUSED',
      enabled: false,
      schedule: { ...source.schedule, nextRunAt: null, lastRunAt: null },
      filters: source.filters,
      actions: { ...source.actions, sendEmailsAutomatically: false },
      limits: source.limits,
    });
    return sendSuccess(res, { agent: copy }, 'Agent duplicated', 201);
  } catch (err) {
    return next(err);
  }
});

router.post('/agents/:id/pause', async (req, res, next) => {
  try {
    const agent = await AgentConfig.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: { enabled: false, status: 'PAUSED', 'schedule.nextRunAt': null } },
      { new: true }
    );
    if (!agent) throw new NotFoundError('Agent not found');
    return sendSuccess(res, { agent }, 'Agent paused');
  } catch (err) {
    return next(err);
  }
});

router.post('/agents/:id/resume', async (req, res, next) => {
  try {
    const existing = await AgentConfig.findOne({ _id: req.params.id, userId: req.user.id });
    if (!existing) throw new NotFoundError('Agent not found');
    existing.enabled = true;
    existing.status = 'ACTIVE';
    existing.schedule.nextRunAt = computeNextRunAt(existing.schedule?.frequency || 'DAILY');
    await existing.save();
    return sendSuccess(res, { agent: existing }, 'Agent resumed');
  } catch (err) {
    return next(err);
  }
});

router.post('/agents/:id/run', async (req, res, next) => {
  try {
    const agent = await AgentConfig.findOne({ _id: req.params.id, userId: req.user.id });
    if (!agent) throw new NotFoundError('Agent not found');

    const todayKey = getIstDateKey();
    const startOfIstDay = new Date(`${todayKey}T00:00:00.000+05:30`);
    const runsToday = await AgentRun.countDocuments({
      userId: req.user.id,
      startedAt: { $gte: startOfIstDay },
    });
    if (runsToday >= env.MAX_AGENT_RUNS_PER_DAY) {
      throw new RateLimitError(`Daily limit of ${env.MAX_AGENT_RUNS_PER_DAY} agent runs reached.`);
    }

    const run = await executeAgentRun(agent);
    return sendSuccess(res, { run }, 'Agent run completed');
  } catch (err) {
    return next(err);
  }
});

router.get('/agents/:id/runs', async (req, res, next) => {
  try {
    const runs = await AgentRun.find({ agentId: req.params.id, userId: req.user.id })
      .sort({ startedAt: -1 })
      .limit(30)
      .lean();
    return sendSuccess(res, { runs });
  } catch (err) {
    return next(err);
  }
});

router.get('/agents/:id/results', async (req, res, next) => {
  try {
    const latestRun = await AgentRun.findOne({
      agentId: req.params.id,
      userId: req.user.id,
      status: 'COMPLETED',
    })
      .sort({ completedAt: -1 })
      .lean();
    return sendSuccess(res, {
      runId: latestRun?._id || null,
      completedAt: latestRun?.completedAt || null,
      results: latestRun?.resultReferences || [],
      statistics: latestRun?.statistics || null,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
