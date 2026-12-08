export function isRetryableError(message = '') {
  const lower = String(message).toLowerCase();
  return (
    lower.includes('timeout') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('429') ||
    lower.includes('503')
  );
}

export async function withStepRetry(fn, maxRetries = 2) {
  let attempt = 0;
  let lastResult = null;
  while (attempt <= maxRetries) {
    attempt += 1;
    lastResult = await fn(attempt);
    if (lastResult?.ok) {
      return { ...lastResult, attempts: attempt };
    }
    if (!isRetryableError(lastResult?.error)) {
      return { ...lastResult, attempts: attempt };
    }
  }
  return { ...lastResult, attempts: attempt };
}
