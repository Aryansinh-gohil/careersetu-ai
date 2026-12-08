export function computeNextRunAt(frequency = 'DAILY', from = new Date()) {
  const next = new Date(from.getTime());
  if (frequency === 'WEEKLY') {
    next.setUTCDate(next.getUTCDate() + 7);
    return next;
  }
  if (frequency === 'MANUAL') {
    return null;
  }
  // DAILY
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}
