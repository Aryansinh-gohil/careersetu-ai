import { randomToken } from '../../utils/crypto.js';
import { getDefaultUserPermissions } from '../guardrails/permissionGuard.js';
import { EXECUTION_LIMITS } from './executionLimits.js';

export function createExecutionContext({
  userId,
  userRole = 'user',
  conversationId = null,
  trigger = 'USER_REQUEST',
  channel = 'CHAT_LOOP',
  intent = 'GENERAL_CHAT',
  activatedSkills = [],
  allowedToolsFromSkills = [],
  limits = {},
}) {
  const mergedLimits = { ...EXECUTION_LIMITS, ...limits };
  return {
    runId: randomToken(12),
    userId: String(userId),
    userRole,
    conversationId: conversationId ? String(conversationId) : null,
    trigger,
    channel,
    intent,
    activatedSkills,
    allowedToolsFromSkills,
    permissions: getDefaultUserPermissions(userRole),
    limits: mergedLimits,
    stepCount: 0,
    toolCallCount: 0,
    aiRequestCount: 0,
    replanCount: 0,
    completedTasks: [],
    failedTasks: [],
    pendingApprovals: [],
    startedAt: Date.now(),
    deadlineAt: Date.now() + mergedLimits.maximumDurationMs,
    status: 'RUNNING',
  };
}
