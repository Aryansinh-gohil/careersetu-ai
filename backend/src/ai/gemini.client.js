import { GoogleGenAI } from '@google/genai';
import { env } from '../config/environment.js';
import { AiCache, AiUsage } from '../models/AiTelemetry.js';
import { getIstDateKey } from '../utils/dateEngine.js';
import { sha256 } from '../utils/crypto.js';
import { logger } from '../config/logger.js';

let sdkClient = null;

export function getGeminiClient() {
  if (!env.GEMINI_API_KEY) return null;
  if (!sdkClient) {
    sdkClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return sdkClient;
}

export async function checkDailyAiBudget(userId) {
  const dateKey = getIstDateKey();
  const count = await AiUsage.countDocuments({
    dateKey,
    cacheHit: false,
    ...(userId ? { userId } : {}),
  });
  return {
    used: count,
    limit: env.GEMINI_MAX_DAILY_REQUESTS,
    remaining: Math.max(0, env.GEMINI_MAX_DAILY_REQUESTS - count),
    exceeded: count >= env.GEMINI_MAX_DAILY_REQUESTS,
  };
}

export async function recordAiUsage({
  userId = null,
  agentId = null,
  taskType = 'CHAT',
  model = env.GEMINI_MODEL,
  usageMetadata = {},
  cacheHit = false,
  error = null,
}) {
  try {
    await AiUsage.create({
      userId,
      agentId,
      taskType,
      model,
      promptTokens: usageMetadata.promptTokenCount || 0,
      outputTokens: usageMetadata.candidatesTokenCount || 0,
      totalTokens: usageMetadata.totalTokenCount || 0,
      estimatedCostUsd: 0,
      cacheHit,
      error,
      dateKey: getIstDateKey(),
    });
  } catch (err) {
    logger.warn({ err: err.message }, 'Failed to record AI usage');
  }
}

export async function generateWithGemini({
  userId = null,
  agentId = null,
  taskType = 'GENERAL',
  model = env.GEMINI_MODEL,
  systemInstruction,
  contents,
  tools = null,
  responseMimeType = null,
  cacheTtlSeconds = 0,
}) {
  const client = getGeminiClient();
  if (!client) {
    return {
      available: false,
      reason: 'GEMINI_NOT_CONFIGURED',
      text: null,
      functionCalls: [],
    };
  }

  const budget = await checkDailyAiBudget(userId);
  if (budget.exceeded) {
    return {
      available: false,
      reason: 'AI_BUDGET_EXCEEDED',
      text: 'Your daily AI budget has been reached. Verified database search is still available.',
      functionCalls: [],
    };
  }

  const cacheKey =
    cacheTtlSeconds > 0
      ? sha256(JSON.stringify({ model, systemInstruction, contents, responseMimeType }))
      : null;

  if (cacheKey) {
    const cached = await AiCache.findOne({ cacheKey, expiresAt: { $gt: new Date() } });
    if (cached) {
      await recordAiUsage({ userId, agentId, taskType, model, cacheHit: true });
      return {
        available: true,
        cached: true,
        text: cached.response.text || '',
        functionCalls: cached.response.functionCalls || [],
      };
    }
  }

  try {
    const config = {};
    if (systemInstruction) config.systemInstruction = systemInstruction;
    if (tools && tools.length > 0) config.tools = [{ functionDeclarations: tools }];
    if (responseMimeType) config.responseMimeType = responseMimeType;

    const response = await client.models.generateContent({
      model: model || env.GEMINI_MODEL,
      contents,
      config,
    });

    const text = response.text || '';
    const functionCalls = response.functionCalls || [];

    await recordAiUsage({
      userId,
      agentId,
      taskType,
      model: model || env.GEMINI_MODEL,
      usageMetadata: response.usageMetadata || {},
      cacheHit: false,
    });

    if (cacheKey && cacheTtlSeconds > 0) {
      await AiCache.findOneAndUpdate(
        { cacheKey },
        {
          cacheKey,
          taskType,
          model: model || env.GEMINI_MODEL,
          response: { text, functionCalls },
          expiresAt: new Date(Date.now() + cacheTtlSeconds * 1000),
        },
        { upsert: true }
      );
    }

    return {
      available: true,
      cached: false,
      text,
      functionCalls,
      raw: response,
    };
  } catch (err) {
    await recordAiUsage({
      userId,
      agentId,
      taskType,
      model: model || env.GEMINI_MODEL,
      cacheHit: false,
      error: err.message,
    });
    logger.warn({ err: err.message, taskType }, 'Gemini generation error');
    return {
      available: false,
      reason: 'GEMINI_ERROR',
      error: err.message,
      text: null,
      functionCalls: [],
    };
  }
}
