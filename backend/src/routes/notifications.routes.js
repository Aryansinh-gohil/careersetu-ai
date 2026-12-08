import express from 'express';
import { z } from 'zod';
import { NOTIFICATION_CATEGORIES } from '@careersetu/shared';
import { requireAuth } from '../middleware/auth.middleware.js';
import { Notification, NotificationPreference } from '../models/Notification.js';
import { OAuthConnection } from '../models/OAuthConnection.js';
import {
  createTelegramLinkingCode,
  handleTelegramWebhook,
} from '../integrations/telegram/telegram.service.js';
import { env } from '../config/environment.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError, UnauthorizedError } from '../utils/errors.js';

const router = express.Router();

// Public Telegram webhook verified via secret token header
router.post('/integrations/telegram/webhook', async (req, res, next) => {
  try {
    if (env.TELEGRAM_WEBHOOK_SECRET) {
      const provided = req.headers['x-telegram-bot-api-secret-token'];
      if (provided !== env.TELEGRAM_WEBHOOK_SECRET) {
        throw new UnauthorizedError('Invalid Telegram webhook secret');
      }
    }
    const result = await handleTelegramWebhook(req.body);
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
});

router.use(['/notifications', '/integrations/telegram/link', '/integrations/telegram/disconnect'], requireAuth);

router.get('/notifications', async (req, res, next) => {
  try {
    const filter = { userId: req.user.id };
    if (req.query.unreadOnly === 'true') filter.readAt = null;
    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(50).lean(),
      Notification.countDocuments({ userId: req.user.id, readAt: null }),
    ]);
    return sendSuccess(res, { notifications, unreadCount });
  } catch (err) {
    return next(err);
  }
});

router.patch('/notifications/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany(
      { userId: req.user.id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    return sendSuccess(res, {}, 'All notifications marked as read');
  } catch (err) {
    return next(err);
  }
});

router.patch('/notifications/:id/read', async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) throw new NotFoundError('Notification not found');
    return sendSuccess(res, { notification });
  } catch (err) {
    return next(err);
  }
});

router.get('/notifications/preferences', async (req, res, next) => {
  try {
    let prefs = await NotificationPreference.findOne({ userId: req.user.id }).lean();
    if (!prefs) {
      prefs = await NotificationPreference.create({ userId: req.user.id });
    }
    return sendSuccess(res, { preferences: prefs });
  } catch (err) {
    return next(err);
  }
});

router.patch('/notifications/preferences', async (req, res, next) => {
  try {
    const schema = z.object({
      enabledCategories: z.array(z.enum(NOTIFICATION_CATEGORIES)).optional(),
      channels: z
        .object({
          inApp: z.boolean().optional(),
          telegram: z.boolean().optional(),
          email: z.boolean().optional(),
        })
        .optional(),
      dailyDigestEnabled: z.boolean().optional(),
      immediateAlertsEnabled: z.boolean().optional(),
      quietHours: z
        .object({
          enabled: z.boolean().optional(),
          start: z.string().regex(/^\d{2}:\d{2}$/).optional(),
          end: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        })
        .optional(),
      reminderDaysBeforeDeadline: z.number().int().min(1).max(30).optional(),
    });
    const parsed = schema.parse(req.body);
    const prefs = await NotificationPreference.findOneAndUpdate(
      { userId: req.user.id },
      { $set: parsed },
      { upsert: true, new: true }
    );
    return sendSuccess(res, { preferences: prefs }, 'Notification preferences updated');
  } catch (err) {
    return next(err);
  }
});

router.post('/integrations/telegram/link', (req, res) => {
  const linkData = createTelegramLinkingCode(req.user.id);
  return sendSuccess(res, linkData, 'Telegram linking code generated');
});

router.delete('/integrations/telegram/disconnect', async (req, res, next) => {
  try {
    await OAuthConnection.findOneAndUpdate(
      { userId: req.user.id, provider: 'telegram' },
      { $set: { status: 'DISCONNECTED' } }
    );
    return sendSuccess(res, {}, 'Telegram disconnected');
  } catch (err) {
    return next(err);
  }
});

export default router;
