import { AuditLog } from '../../models/AuditLog.js';

export const RISK_LEVELS = Object.freeze({
  READ_ONLY: 'READ_ONLY',
  INTERNAL_WRITE: 'INTERNAL_WRITE',
  EXTERNAL_READ: 'EXTERNAL_READ',
  EXTERNAL_WRITE: 'EXTERNAL_WRITE',
  SENSITIVE: 'SENSITIVE',
});

export function getDefaultUserPermissions(role = 'user') {
  const base = [
    'profile:read',
    'jobs:read',
    'companies:read',
    'documents:read',
    'research:read',
    'resumes:read',
    'applications:read',
    'applications:write',
    'applications:send',
    'memory:read',
    'memory:write',
    'agents:read',
    'calendar:read',
    'notifications:read',
  ];
  if (role === 'admin') {
    base.push('admin:read', 'admin:write');
  }
  return base;
}

export async function authorizeToolExecution({ tool, executionContext, args }) {
  if (!executionContext?.userId) {
    return { allowed: false, reason: 'Unauthenticated execution context' };
  }

  // Strip any model-supplied userId
  if (args && Object.prototype.hasOwnProperty.call(args, 'userId')) {
    delete args.userId;
  }

  // Never allow open chatbot loop to execute EXTERNAL_WRITE tools directly
  if (tool.riskLevel === RISK_LEVELS.EXTERNAL_WRITE && executionContext.channel === 'CHAT_LOOP') {
    await logDenied(executionContext, tool.name, 'EXTERNAL_WRITE forbidden in autonomous chat loop');
    return {
      allowed: false,
      reason: `Tool "${tool.name}" performs external writes and requires explicit user approval outside the chat loop.`,
    };
  }

  // Check activated skill tool allowlist when running in skill-scoped workflow
  if (
    Array.isArray(executionContext.allowedToolsFromSkills) &&
    executionContext.allowedToolsFromSkills.length > 0 &&
    !executionContext.allowedToolsFromSkills.includes(tool.name)
  ) {
    await logDenied(executionContext, tool.name, 'Tool not in activated skills allowlist');
    return {
      allowed: false,
      reason: `Tool "${tool.name}" is not authorized by the currently activated skills.`,
    };
  }

  // Check required user permissions
  const userPerms = new Set(executionContext.permissions || []);
  for (const perm of tool.requiredPermissions || []) {
    if (!userPerms.has(perm)) {
      await logDenied(executionContext, tool.name, `Missing permission ${perm}`);
      return { allowed: false, reason: `Missing required permission: ${perm}` };
    }
  }

  return { allowed: true };
}

async function logDenied(ctx, toolName, reason) {
  try {
    await AuditLog.create({
      userId: ctx.userId,
      action: 'TOOL_EXECUTION_DENIED',
      resourceType: 'AgentTool',
      resourceId: toolName,
      outcome: 'DENIED',
      metadata: { reason, runId: ctx.runId || null },
    });
  } catch {
    // Non-blocking audit log
  }
}
