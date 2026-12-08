import { AiMemory } from '../../models/AiMemory.js';
import { UserPreferences } from '../../models/UserPreferences.js';
import { AiCache } from '../../models/AiTelemetry.js';

const FORBIDDEN_MEMORY_KEYS = ['password', 'token', 'secret', 'apiKey', 'aadhaar', 'pan', 'dob', 'dateOfBirth'];

export async function getAuthorizedMemoriesForContext(userId, limit = 15) {
  const prefs = await UserPreferences.findOne({ userId }).lean();
  if (prefs && prefs.aiMemoryEnabled === false) {
    return [];
  }
  return AiMemory.find({
    userId,
    confirmationStatus: 'CONFIRMED',
    sensitivity: { $ne: 'SENSITIVE_RESTRICTED' },
  })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .lean();
}

export async function upsertUserMemory({
  userId,
  category,
  key,
  value,
  source = 'EXPLICIT_USER',
  confidence = 1,
  confirmationStatus = 'CONFIRMED',
  sensitivity = 'PUBLIC_CAREER',
  reason = '',
  expiresAt = null,
}) {
  const keyLower = String(key || '').toLowerCase();
  if (FORBIDDEN_MEMORY_KEYS.some((bad) => keyLower.includes(bad.toLowerCase()))) {
    throw new Error('Sensitive credentials or restricted personal identifiers cannot be stored in AI memory.');
  }

  // Never auto-confirm inferred preferences
  const effectiveStatus = source === 'INFERRED' && confirmationStatus === 'CONFIRMED'
    ? 'PENDING_REVIEW'
    : confirmationStatus;

  const memory = await AiMemory.findOneAndUpdate(
    { userId, category, key },
    {
      $set: {
        value,
        source,
        confidence,
        confirmationStatus: effectiveStatus,
        sensitivity,
        reason,
        expiresAt,
        lastUsedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  await invalidateUserAiCache(userId);
  return memory;
}

export async function invalidateUserAiCache(_userId) {
  // Clear short-lived AI response cache when user memories change
  await AiCache.deleteMany({ taskType: { $regex: /^ORCH_|^CHAT_/ } });
}
