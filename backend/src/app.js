import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { API_PREFIX } from '@careersetu/shared';
import { env } from './config/environment.js';
import { logger } from './config/logger.js';
import { connectDatabase, isDatabaseReady } from './config/database.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { sanitizeNoSqlInput } from './middleware/security.middleware.js';
import authRoutes from './routes/auth.routes.js';
import profileRoutes from './routes/profile.routes.js';
import jobsRoutes from './routes/jobs.routes.js';
import resumesRoutes from './routes/resumes.routes.js';
import applicationsRoutes from './routes/applications.routes.js';
import integrationsRoutes from './routes/integrations.routes.js';
import chatRoutes from './routes/chat.routes.js';
import memoryRoutes from './routes/memory.routes.js';
import agentsRoutes from './routes/agents.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import careerRoutes from './routes/career.routes.js';
import adminRoutes from './routes/admin.routes.js';
import cronRoutes from './routes/cron.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
  app.use(sanitizeNoSqlInput);

  if (!env.isTest) {
    app.use(pinoHttp({ logger }));
  }

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.isTest ? 1000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const livenessHandler = (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'careersetu-backend' });
  };

  const readinessHandler = (_req, res) => {
    const dbReady = isDatabaseReady();
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ready' : 'unavailable',
      database: dbReady ? 'connected' : 'disconnected',
    });
  };

  app.get('/health', livenessHandler);
  app.get('/health/live', livenessHandler);
  app.get('/ready', readinessHandler);
  app.get('/health/ready', readinessHandler);

  // Ensure DB connection for serverless invocations
  app.use(API_PREFIX, apiLimiter, async (_req, _res, next) => {
    try {
      if (!isDatabaseReady() && !env.isTest) {
        await connectDatabase();
      }
      return next();
    } catch (err) {
      return next(err);
    }
  });

  app.use(cronRoutes);
  app.use(`${API_PREFIX}/auth`, authRoutes);
  app.use(API_PREFIX, profileRoutes);
  app.use(API_PREFIX, jobsRoutes);
  app.use(API_PREFIX, resumesRoutes);
  app.use(API_PREFIX, applicationsRoutes);
  app.use(API_PREFIX, integrationsRoutes);
  app.use(API_PREFIX, chatRoutes);
  app.use(API_PREFIX, memoryRoutes);
  app.use(API_PREFIX, agentsRoutes);
  app.use(API_PREFIX, notificationsRoutes);
  app.use(API_PREFIX, dashboardRoutes);
  app.use(API_PREFIX, careerRoutes);
  app.use(API_PREFIX, adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
