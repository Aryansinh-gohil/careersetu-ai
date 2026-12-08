import axios from 'axios';
import { OAuthConnection } from '../../models/OAuthConnection.js';
import { ItJob } from '../../models/ItJob.js';
import { GovernmentJob } from '../../models/GovernmentJob.js';
import { AgentConfig } from '../../models/AgentConfig.js';
import { Application } from '../../models/Application.js';
import { generateDailyBriefing } from '../../services/briefing.service.js';
import { env } from '../../config/environment.js';
import { randomToken } from '../../utils/crypto.js';

// In-memory transient linking codes with TTL (10 min); in multi-instance production store in MongoDB
const pendingLinkCodes = new Map();

export function createTelegramLinkingCode(userId) {
  const code = `CS-${randomToken(4).toUpperCase()}`;
  pendingLinkCodes.set(code, {
    userId: String(userId),
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
  return {
    code,
    botUsername: env.TELEGRAM_BOT_USERNAME || null,
    expiresInSeconds: 600,
  };
}

export async function handleTelegramWebhook(update) {
  const message = update?.message;
  if (!message || !message.chat?.id || !message.text) {
    return { handled: false };
  }

  const chatId = String(message.chat.id);
  const text = message.text.trim();

  if (text.startsWith('/start')) {
    const parts = text.split(/\s+/);
    const code = parts[1];
    if (code && pendingLinkCodes.has(code)) {
      const entry = pendingLinkCodes.get(code);
      if (entry.expiresAt > Date.now()) {
        await OAuthConnection.findOneAndUpdate(
          { userId: entry.userId, provider: 'telegram' },
          {
            userId: entry.userId,
            provider: 'telegram',
            providerAccountId: chatId,
            username: message.from?.username || null,
            status: 'CONNECTED',
            lastVerifiedAt: new Date(),
          },
          { upsert: true }
        );
        pendingLinkCodes.delete(code);
        await replyTelegram(chatId, 'CareerSetu AI account linked successfully. Send /today for your briefing.');
        return { handled: true, linked: true };
      }
    }
    await replyTelegram(
      chatId,
      'Welcome to CareerSetu AI. Generate a linking code in CareerSetu Web Settings and send: /start YOUR_CODE'
    );
    return { handled: true };
  }

  const conn = await OAuthConnection.findOne({
    provider: 'telegram',
    providerAccountId: chatId,
    status: 'CONNECTED',
  }).lean();

  if (!conn) {
    await replyTelegram(chatId, 'Your Telegram is not linked. Please generate a link code in CareerSetu AI Settings.');
    return { handled: true };
  }

  const userId = conn.userId;
  let reply = 'Available commands: /today, /jobs, /govjobs, /deadlines, /agents, /applications, /settings';

  if (text === '/today') {
    const b = await generateDailyBriefing(userId);
    reply = `Daily Briefing:\n• New IT Jobs (24h): ${b.itOpportunities.newMatchingCount}\n• New Govt Notices (24h): ${b.governmentRecruitment.newNoticesCount}\n• Drafts Awaiting Approval: ${b.careerManagement.draftsAwaitingApproval}\n\nOpen web app to review & approve drafts.`;
  } else if (text === '/jobs') {
    const jobs = await ItJob.find({ isDemo: false, availabilityStatus: 'ACTIVE' }).sort({ discoveredAt: -1 }).limit(5).lean();
    reply = jobs.length
      ? jobs.map((j, i) => `${i + 1}. ${j.title} — ${j.companyName} (${j.location?.city || 'Remote'})`).join('\n')
      : 'No active IT jobs in database.';
  } else if (text === '/govjobs') {
    const jobs = await GovernmentJob.find({ isDemo: false }).sort({ updatedAt: -1 }).limit(5).lean();
    reply = jobs.length
      ? jobs.map((j, i) => `${i + 1}. ${j.title} [${j.recruitmentBoard}] — End: ${j.importantDates?.applicationEndDate || 'Check notice'}`).join('\n')
      : 'No government notices in database.';
  } else if (text === '/deadlines') {
    const jobs = await GovernmentJob.find({
      isDemo: false,
      'importantDates.applicationEndTimestamp': { $gte: new Date() },
    })
      .sort({ 'importantDates.applicationEndTimestamp': 1 })
      .limit(5)
      .lean();
    reply = jobs.length
      ? jobs.map((j) => `• ${j.title} — Closes ${j.importantDates?.applicationEndDate}`).join('\n')
      : 'No upcoming government deadlines recorded.';
  } else if (text === '/agents') {
    const agents = await AgentConfig.find({ userId }).lean();
    reply = agents.length
      ? agents.map((a) => `• ${a.name} (${a.status})`).join('\n')
      : 'No personal AI agents configured yet.';
  } else if (text === '/applications') {
    const count = await Application.countDocuments({ userId, status: 'AWAITING_APPROVAL' });
    reply = `You have ${count} application draft(s) awaiting approval on the CareerSetu AI web app. Sending emails is only permitted after web approval.`;
  } else if (text === '/settings') {
    reply = `Manage notification preferences & disconnect Telegram in CareerSetu AI Settings (${env.CLIENT_URL}/settings).`;
  }

  await replyTelegram(chatId, reply);
  return { handled: true };
}

async function replyTelegram(chatId, text) {
  if (!env.capabilities.telegramConfigured) return;
  await axios.post(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    { chat_id: chatId, text },
    { timeout: 5000 }
  );
}
