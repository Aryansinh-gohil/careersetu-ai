import { format, formatDistanceToNow, isToday, isYesterday, subDays } from 'date-fns';

export function getTimeGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatIstDate(value) {
  if (!value) return 'Not specified';
  try {
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return String(value);
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(dt);
  } catch {
    return String(value);
  }
}

export function formatIstDateTime(value) {
  if (!value) return 'Not verified yet';
  try {
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return String(value);
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt);
  } catch {
    return String(value);
  }
}

export function formatRelativeTime(value) {
  if (!value) return 'Unknown';
  try {
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return 'Unknown';
    return formatDistanceToNow(dt, { addSuffix: true });
  } catch {
    return 'Unknown';
  }
}

export function formatSalaryDisplay(salary) {
  if (!salary) return 'Not disclosed';
  if (salary.raw) return salary.raw;
  if (salary.min != null && salary.max != null) {
    return `${salary.currency || 'INR'} ${salary.min.toLocaleString('en-IN')} – ${salary.max.toLocaleString('en-IN')}`;
  }
  if (salary.min != null) return `${salary.currency || 'INR'} ${salary.min.toLocaleString('en-IN')}+`;
  return 'Not disclosed';
}

export function groupConversationsByDate(conversations = []) {
  const sevenDaysAgo = subDays(new Date(), 7);
  const groups = {
    today: [],
    yesterday: [],
    previous7Days: [],
    older: [],
  };

  for (const conv of conversations) {
    const dt = new Date(conv.lastMessageAt || conv.updatedAt || conv.createdAt);
    if (Number.isNaN(dt.getTime())) {
      groups.older.push(conv);
      continue;
    }
    if (isToday(dt)) groups.today.push(conv);
    else if (isYesterday(dt)) groups.yesterday.push(conv);
    else if (dt >= sevenDaysAgo) groups.previous7Days.push(conv);
    else groups.older.push(conv);
  }

  return groups;
}

export function formatEventTimeLabel(event) {
  if (!event?.startAt) return 'Date unavailable';
  const dt = new Date(event.startAt);
  if (Number.isNaN(dt.getTime())) return 'Date unavailable';
  if (event.allDay) return format(dt, 'dd MMM yyyy');
  return formatIstDateTime(dt);
}
