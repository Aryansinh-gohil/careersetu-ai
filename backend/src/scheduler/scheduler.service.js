import { AgentConfig } from '../models/AgentConfig.js';
import { getIstDateKey } from '../utils/dateEngine.js';
import {
  claimNextDueTask,
  completeTask,
  enqueueTask,
  failTask,
} from './taskQueue.service.js';
import { TASK_HANDLERS } from './taskHandlers.js';
import { logger } from '../config/logger.js';

export async function enqueueDailySchedule(now = new Date()) {
  const dateKey = getIstDateKey(now);
  const enqueued = [];

  const dailyTasks = [
    { taskType: 'DISCOVER_IT_JOBS', priority: 9, idempotencyKey: `daily-it-${dateKey}` },
    { taskType: 'DISCOVER_GOVERNMENT_JOBS', priority: 9, idempotencyKey: `daily-govt-${dateKey}` },
    { taskType: 'VERIFY_EXISTING_JOBS', priority: 8, idempotencyKey: `daily-verify-${dateKey}` },
    { taskType: 'MONITOR_COMPANIES', priority: 7, idempotencyKey: `daily-companies-${dateKey}` },
    { taskType: 'TRACK_RECRUITMENT_EVENTS', priority: 7, idempotencyKey: `daily-events-${dateKey}` },
    { taskType: 'CHECK_DEADLINES', priority: 8, idempotencyKey: `daily-deadlines-${dateKey}` },
    { taskType: 'GENERATE_DAILY_BRIEFING', priority: 5, idempotencyKey: `daily-briefing-${dateKey}` },
    { taskType: 'CLEAN_TEMPORARY_DATA', priority: 2, idempotencyKey: `daily-clean-${dateKey}` },
  ];

  for (const t of dailyTasks) {
    const task = await enqueueTask({
      taskType: t.taskType,
      priority: t.priority,
      scheduledFor: now,
      idempotencyKey: t.idempotencyKey,
    });
    enqueued.push(task);
  }

  // Enqueue due user-configured recurring agents
  const dueAgents = await AgentConfig.find({
    enabled: true,
    status: 'ACTIVE',
    'schedule.frequency': { $ne: 'MANUAL' },
    $or: [{ 'schedule.nextRunAt': null }, { 'schedule.nextRunAt': { $lte: now } }],
  })
    .limit(50)
    .lean();

  for (const agent of dueAgents) {
    const task = await enqueueTask({
      taskType: 'EVALUATE_AGENT',
      payload: { agentId: String(agent._id) },
      priority: 6,
      scheduledFor: now,
      idempotencyKey: `agent-eval-${agent._id}-${dateKey}`,
    });
    enqueued.push(task);
  }

  return enqueued;
}

export async function processTaskQueueBatch({ maxTasks = 10, workerId = 'cron-worker' } = {}) {
  const processed = [];

  for (let i = 0; i < maxTasks; i += 1) {
    const task = await claimNextDueTask(workerId);
    if (!task) break;

    const handler = TASK_HANDLERS[task.taskType];
    if (!handler) {
      await failTask(task, `No task handler registered for ${task.taskType}`);
      processed.push({ taskId: String(task._id), taskType: task.taskType, status: 'FAILED' });
      continue;
    }

    try {
      const checkpoint = await handler(task.payload || {});
      await completeTask(task._id, checkpoint);
      processed.push({
        taskId: String(task._id),
        taskType: task.taskType,
        status: 'COMPLETED',
        checkpoint,
      });
    } catch (err) {
      logger.warn({ taskId: task._id, taskType: task.taskType, err: err.message }, 'Scheduled task failed');
      const updated = await failTask(task, err.message);
      processed.push({
        taskId: String(task._id),
        taskType: task.taskType,
        status: updated.status,
        error: err.message,
      });
    }
  }

  return processed;
}
