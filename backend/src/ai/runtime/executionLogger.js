import { logger } from '../../config/logger.js';

export function logOrchestrationEvent(event, payload = {}) {
  logger.info(
    {
      component: 'agent-orchestrator',
      event,
      runId: payload.runId || null,
      workflowId: payload.workflowId ? String(payload.workflowId) : null,
      userId: payload.userId ? String(payload.userId) : null,
      intent: payload.intent || null,
      status: payload.status || null,
    },
    `Orchestrator: ${event}`
  );
}
