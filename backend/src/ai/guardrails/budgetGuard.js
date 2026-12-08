import { checkDailyAiBudget } from '../gemini.client.js';

export async function checkExecutionBudget(ctx) {
  if (ctx.stepCount >= ctx.limits.maximumSteps) {
    return { ok: false, reason: `Maximum workflow steps (${ctx.limits.maximumSteps}) reached` };
  }
  if (ctx.toolCallCount >= ctx.limits.maximumToolCalls) {
    return { ok: false, reason: `Maximum tool calls (${ctx.limits.maximumToolCalls}) reached` };
  }
  if (Date.now() > ctx.deadlineAt) {
    return { ok: false, reason: 'Execution time budget exceeded' };
  }
  const aiBudget = await checkDailyAiBudget(ctx.userId);
  return { ok: true, aiBudget };
}
