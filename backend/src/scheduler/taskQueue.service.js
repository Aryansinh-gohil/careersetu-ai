import { ScheduledTask } from '../models/ScheduledTask.js';
import { randomToken } from '../utils/crypto.js';

const DEFAULT_LEASE_MS = 120 * 1000;

export async function enqueueTask({
  taskType,
  payload = {},
  priority = 5,
  scheduledFor = new Date(),
  idempotencyKey = null,
  maxAttempts = 3,
}) {
  if (idempotencyKey) {
    const existing = await ScheduledTask.findOne({ idempotencyKey });
    if (existing) return existing;
  }
  return ScheduledTask.create({
    taskType,
    payload,
    priority,
    scheduledFor,
    idempotencyKey,
    maxAttempts,
    status: 'PENDING',
  });
}

export async function claimNextDueTask(workerId = `worker-${randomToken(4)}`, leaseMs = DEFAULT_LEASE_MS) {
  const now = new Date();
  const leaseExpiresAt = new Date(now.getTime() + leaseMs);

  // Atomically claim either a due PENDING/RETRY_PENDING task or recover an expired lease
  return ScheduledTask.findOneAndUpdate(
    {
      $or: [
        { status: { $in: ['PENDING', 'RETRY_PENDING'] }, scheduledFor: { $lte: now } },
        { status: { $in: ['CLAIMED', 'RUNNING'] }, leaseExpiresAt: { $lte: now } },
      ],
    },
    {
      $set: {
        status: 'RUNNING',
        workerId,
        leaseExpiresAt,
      },
      $inc: { attemptCount: 1 },
    },
    {
      sort: { priority: -1, scheduledFor: 1 },
      new: true,
    }
  );
}

export async function completeTask(taskId, checkpoint = null) {
  return ScheduledTask.findByIdAndUpdate(
    taskId,
    {
      $set: {
        status: 'COMPLETED',
        completedAt: new Date(),
        leaseExpiresAt: null,
        checkpoint,
      },
    },
    { new: true }
  );
}

export async function failTask(task, errorMessage) {
  const canRetry = task.attemptCount < task.maxAttempts;
  if (!canRetry) {
    return ScheduledTask.findByIdAndUpdate(
      task._id,
      {
        $set: {
          status: 'DEAD_LETTER',
          lastError: errorMessage,
          leaseExpiresAt: null,
        },
      },
      { new: true }
    );
  }

  const backoffMs = Math.min(60 * 60 * 1000, Math.pow(2, task.attemptCount) * 60 * 1000);
  return ScheduledTask.findByIdAndUpdate(
    task._id,
    {
      $set: {
        status: 'RETRY_PENDING',
        lastError: errorMessage,
        scheduledFor: new Date(Date.now() + backoffMs),
        leaseExpiresAt: null,
      },
    },
    { new: true }
  );
}
