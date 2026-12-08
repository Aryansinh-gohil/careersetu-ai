export function validateToolInput(tool, rawArgs = {}) {
  const sanitized = { ...(rawArgs || {}) };
  // Never accept AI-supplied userId
  if (Object.prototype.hasOwnProperty.call(sanitized, 'userId')) {
    delete sanitized.userId;
  }
  const parsed = tool.inputSchema.safeParse(sanitized);
  if (!parsed.success) {
    return {
      valid: false,
      error: 'Invalid tool arguments',
      details: parsed.error.flatten().fieldErrors,
    };
  }
  return { valid: true, data: parsed.data };
}
