import app from './app.js';
import { connectDatabase } from './config/database.js';
import { env, validateProductionSecrets } from './config/environment.js';
import { logger } from './config/logger.js';
import { ensureDefaultSources } from './scrapers/discovery.service.js';

async function startServer() {
  validateProductionSecrets();
  await connectDatabase();
  await ensureDefaultSources();

  app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'CareerSetu AI backend listening');
  });
}

startServer().catch((err) => {
  logger.error({ err: err.message }, 'Failed to start backend server');
  process.exit(1);
});
