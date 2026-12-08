import express from 'express';
import { requireCronAuth } from '../middleware/auth.middleware.js';
import { enqueueDailySchedule, processTaskQueueBatch } from '../scheduler/scheduler.service.js';
import { connectDatabase, isDatabaseReady } from '../config/database.js';
import { env } from '../config/environment.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { UnauthorizedError } from '../utils/errors.js';

const router = express.Router();

async function handleDailyCron(_req, res, next) {
  try {
    if (!isDatabaseReady() && !env.isTest) {
      await connectDatabase();
    }
    const enqueued = await enqueueDailySchedule();
    const processed = await processTaskQueueBatch({ maxTasks: 12, workerId: 'vercel-cron-daily' });
    return sendSuccess(
      res,
      {
        enqueuedCount: enqueued.length,
        processedCount: processed.length,
        processed,
      },
      'Daily scheduled execution completed'
    );
  } catch (err) {
    return next(err);
  }
}

router.get('/api/cron/daily', requireCronAuth, handleDailyCron);
router.post('/api/cron/daily', requireCronAuth, handleDailyCron);

router.post('/api/v1/worker/run', async (req, res, next) => {
  try {
    const secret = req.headers['x-worker-secret'] || req.headers.authorization?.replace('Bearer ', '');
    if (!secret || secret !== env.WORKER_SECRET) {
      throw new UnauthorizedError('Invalid worker authorization secret');
    }
    if (!isDatabaseReady() && !env.isTest) {
      await connectDatabase();
    }
    const maxTasks = Math.min(25, Math.max(1, Number.parseInt(req.body?.maxTasks, 10) || 10));
    const processed = await processTaskQueueBatch({ maxTasks, workerId: 'external-worker' });
    return sendSuccess(res, { processedCount: processed.length, processed }, 'Worker batch completed');
  } catch (err) {
    return next(err);
  }
});

export default router;
