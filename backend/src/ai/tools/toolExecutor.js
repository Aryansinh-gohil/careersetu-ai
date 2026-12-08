import { ToolExecutionLog } from '../../models/AiTelemetry.js';
import { getToolDefinition } from './toolRegistry.js';
import { validateToolInput } from './toolValidator.js';
import { authorizeToolExecution } from '../guardrails/permissionGuard.js';

export async function executeToolSafely(toolName, rawArgs, executionContext) {
  const start = Date.now();
  const tool = getToolDefinition(toolName);

  if (!tool) {
    await safeLogTool({
      userId: executionContext.userId,
      conversationId: executionContext.conversationId,
      toolName,
      status: 'DENIED',
      errorMessage: 'Unknown tool',
    });
    return { ok: false, error: `Unknown tool "${toolName}".` };
  }

  const authz = await authorizeToolExecution({
    tool,
    executionContext,
    args: rawArgs,
  });

  if (!authz.allowed) {
    await safeLogTool({
      userId: executionContext.userId,
      conversationId: executionContext.conversationId,
      toolName,
      status: 'DENIED',
      errorMessage: authz.reason,
    });
    return { ok: false, error: authz.reason };
  }

  const validation = validateToolInput(tool, rawArgs);
  if (!validation.valid) {
    await safeLogTool({
      userId: executionContext.userId,
      conversationId: executionContext.conversationId,
      toolName,
      argsSummary: rawArgs,
      status: 'FAILED',
      errorMessage: validation.error,
    });
    return { ok: false, error: validation.error, details: validation.details };
  }

  const timeoutMs = tool.timeoutMs || 8000;
  try {
    const result = await Promise.race([
      tool.handler(
        {
          userId: executionContext.userId,
          conversationId: executionContext.conversationId,
          runId: executionContext.runId,
        },
        validation.data
      ),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`Tool ${toolName} timed out after ${timeoutMs}ms`)), timeoutMs)
      ),
    ]);

    executionContext.toolCallCount += 1;

    await safeLogTool({
      userId: executionContext.userId,
      conversationId: executionContext.conversationId,
      toolName,
      argsSummary: validation.data,
      status: 'SUCCESS',
      durationMs: Date.now() - start,
    });

    return { ok: true, data: result };
  } catch (err) {
    await safeLogTool({
      userId: executionContext.userId,
      conversationId: executionContext.conversationId,
      toolName,
      argsSummary: validation.data,
      status: 'FAILED',
      durationMs: Date.now() - start,
      errorMessage: err.message,
    });
    return { ok: false, error: err.message };
  }
}

async function safeLogTool(entry) {
  try {
    await ToolExecutionLog.create(entry);
  } catch {
    // Non-blocking telemetry
  }
}
