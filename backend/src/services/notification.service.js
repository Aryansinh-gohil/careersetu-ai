import axios from 'axios';
import { Notification, NotificationPreference } from '../models/Notification.js';
import { OAuthConnection } from '../models/OAuthConnection.js';
import { env } from '../config/environment.js';
import { logger } from '../config/logger.js';

export async function createNotification({
  userId,
  category,
  title,
  message,
  link = null,
  dedupeKey,
  metadata = {},
}) {
  const prefs = await NotificationPreference.findOne({ userId }).lean();
  if (prefs && prefs.enabledCategories?.length > 0 && !prefs.enabledCategories.includes(category)) {
    return null;
  }

  try {
    const existing = await Notification.findOne({ userId, dedupeKey });
    if (existing) return existing;

    const deliveredChannels = ['inApp'];
    const notif = await Notification.create({
      userId,
      category,
      title,
      message,
      link,
      dedupeKey,
      deliveredChannels,
      metadata,
    });

    if (prefs?.channels?.telegram && env.capabilities.telegramConfigured) {
      const tg = await OAuthConnection.findOne({
        userId,
        provider: 'telegram',
        status: 'CONNECTED',
      }).lean();
      if (tg?.providerAccountId) {
        try {
          await axios.post(
            `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
            {
              chat_id: tg.providerAccountId,
              text: `${title}\n\n${message}`,
            },
            { timeout: 5000 }
          );
          notif.deliveredChannels.push('telegram');
          await notif.save();
        } catch (tgErr) {
          logger.warn({ err: tgErr.message }, 'Telegram notification delivery failed');
        }
      }
    }

    return notif;
  } catch (err) {
    if (err.code === 11000) return null;
    throw err;
  }
}
