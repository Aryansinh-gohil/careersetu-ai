import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const boolFlag = (defaultValue = false) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return defaultValue;
      return val.toLowerCase() === 'true' || val === '1';
    });

const intFlag = (defaultValue) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return defaultValue;
      const parsed = Number.parseInt(val, 10);
      return Number.isNaN(parsed) ? defaultValue : parsed;
    });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: intFlag(5000),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/careersetu_ai'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  SERVER_URL: z.string().default('http://localhost:5000'),
  JWT_ACCESS_SECRET: z
    .string()
    .default('dev-access-secret-do-not-use-in-production-replace-with-64-chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .default('dev-refresh-secret-do-not-use-in-production-replace-with-64-chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  TOKEN_ENCRYPTION_KEY: z
    .string()
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),

  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  GEMINI_FAST_MODEL: z.string().default('gemini-2.5-flash-lite'),
  GEMINI_SEARCH_GROUNDING_ENABLED: boolFlag(false),
  GEMINI_MAX_DAILY_REQUESTS: intFlag(100),
  GEMINI_MAX_TOOL_CALLS: intFlag(8),

  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_LOGIN_REDIRECT_URI: z
    .string()
    .default('http://localhost:5000/api/v1/auth/google/callback'),
  GOOGLE_GMAIL_REDIRECT_URI: z
    .string()
    .default('http://localhost:5000/api/v1/integrations/gmail/callback'),

  GMAIL_ENABLED: boolFlag(false),
  GMAIL_REPLY_INTELLIGENCE_ENABLED: boolFlag(false),

  GOOGLE_CALENDAR_ENABLED: boolFlag(false),
  GOOGLE_CALENDAR_REDIRECT_URI: z
    .string()
    .default('http://localhost:5000/api/v1/integrations/calendar/callback'),

  TELEGRAM_ENABLED: boolFlag(false),
  TELEGRAM_BOT_TOKEN: z.string().optional().default(''),
  TELEGRAM_BOT_USERNAME: z.string().optional().default(''),
  TELEGRAM_WEBHOOK_SECRET: z.string().optional().default(''),

  CRON_SECRET: z.string().default('dev-cron-secret'),
  WORKER_SECRET: z.string().default('dev-worker-secret'),

  MAX_APPLICATION_EMAILS_PER_DAY: intFlag(5),
  MAX_AGENT_RUNS_PER_DAY: intFlag(10),
  MAX_DRAFTS_PER_AGENT_RUN: intFlag(3),

  DISCOVERY_BATCH_SIZE: intFlag(10),
  SCRAPER_CONCURRENCY: intFlag(3),
  SCRAPER_TIMEOUT_MS: intFlag(15000),
  MAX_SOURCE_DOWNLOAD_BYTES: intFlag(10000000),

  DEFAULT_TIMEZONE: z.string().default('Asia/Kolkata'),
  DEFAULT_LANGUAGE: z.string().default('en'),

  ENABLE_LIVE_RESEARCH: boolFlag(false),
  ENABLE_INTERVIEW_AGENT: boolFlag(false),
  ENABLE_GOVERNMENT_EXAM_PREPARATION: boolFlag(false),

  LOG_LEVEL: z.string().default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  capabilities: {
    geminiConfigured: Boolean(parsed.data.GEMINI_API_KEY),
    googleOAuthConfigured: Boolean(
      parsed.data.GOOGLE_CLIENT_ID && parsed.data.GOOGLE_CLIENT_SECRET
    ),
    gmailConfigured: Boolean(
      parsed.data.GMAIL_ENABLED &&
        parsed.data.GOOGLE_CLIENT_ID &&
        parsed.data.GOOGLE_CLIENT_SECRET
    ),
    telegramConfigured: Boolean(
      parsed.data.TELEGRAM_ENABLED && parsed.data.TELEGRAM_BOT_TOKEN
    ),
    liveResearchEnabled: Boolean(parsed.data.ENABLE_LIVE_RESEARCH),
    interviewAgentEnabled: Boolean(parsed.data.ENABLE_INTERVIEW_AGENT),
  },
});

export function validateProductionSecrets() {
  if (!env.isProduction) return;
  const insecureDefaults = [
    env.JWT_ACCESS_SECRET.includes('dev-access-secret'),
    env.JWT_REFRESH_SECRET.includes('dev-refresh-secret'),
    env.TOKEN_ENCRYPTION_KEY ===
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    env.CRON_SECRET === 'dev-cron-secret',
  ];
  if (insecureDefaults.some(Boolean)) {
    throw new Error('Insecure default secrets detected in production environment');
  }
}
