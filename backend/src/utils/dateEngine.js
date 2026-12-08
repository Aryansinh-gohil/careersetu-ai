const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const GUJARATI_DIGITS = {
  '૦': '0',
  '૧': '1',
  '૨': '2',
  '૩': '3',
  '૪': '4',
  '૫': '5',
  '૬': '6',
  '૭': '7',
  '૮': '8',
  '૯': '9',
};

const MONTH_MAP = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export function normalizeNumerals(input = '') {
  return String(input).replace(/[૦-૯]/g, (ch) => GUJARATI_DIGITS[ch] ?? ch);
}

/**
 * Parse Indian/Gujarati/ISO date strings into canonical YYYY-MM-DD without inventing times.
 * Supports: YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD Mon YYYY, and Gujarati numerals.
 */
export function parseNormalizedDate(raw) {
  if (!raw) return null;
  const cleaned = normalizeNumerals(String(raw)).trim();

  // ISO YYYY-MM-DD
  let match = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    const [, y, m, d] = match;
    return formatIsoDate(Number(y), Number(m), Number(d));
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  match = cleaned.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (match) {
    const [, d, m, y] = match;
    return formatIsoDate(Number(y), Number(m), Number(d));
  }

  // DD Month YYYY (e.g., 15 March 2026)
  match = cleaned.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (match) {
    const [, d, monStr, y] = match;
    const m = MONTH_MAP[monStr.toLowerCase()];
    if (m) return formatIsoDate(Number(y), m, Number(d));
  }

  return null;
}

function formatIsoDate(year, month, day) {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getIstDateKey(date = new Date()) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

/**
 * Converts a date-only YYYY-MM-DD into end-of-day IST timestamp (23:59:59.999+05:30)
 * strictly for internal deadline ordering; never presents an invented clock time to users.
 */
export function dateKeyToIstEndOfDay(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  return new Date(`${dateStr}T23:59:59.999+05:30`);
}

export function computeDaysRemaining(dateStr, now = new Date()) {
  const normalized = parseNormalizedDate(dateStr);
  if (!normalized) return null;
  const todayIst = getIstDateKey(now);
  const start = new Date(`${todayIst}T00:00:00Z`).getTime();
  const end = new Date(`${normalized}T00:00:00Z`).getTime();
  return Math.round((end - start) / (24 * 60 * 60 * 1000));
}

export function deriveGovernmentApplicationStatus(importantDates = {}, currentStage = 'UNKNOWN', now = new Date()) {
  if (currentStage === 'RECRUITMENT_CANCELLED') {
    return 'CANCELLED';
  }
  const start = parseNormalizedDate(importantDates.applicationStartDate);
  const end = parseNormalizedDate(importantDates.applicationEndDate);
  const todayIst = getIstDateKey(now);

  if (!start && !end) {
    return 'UNKNOWN';
  }
  if (start && todayIst < start) {
    return 'UPCOMING';
  }
  if (end) {
    if (todayIst > end) {
      return 'CLOSED';
    }
    const daysLeft = computeDaysRemaining(end, now);
    if (daysLeft !== null && daysLeft <= 5 && daysLeft >= 0) {
      return currentStage === 'APPLICATION_EXTENDED' ? 'EXTENDED' : 'CLOSING_SOON';
    }
    return currentStage === 'APPLICATION_EXTENDED' ? 'EXTENDED' : 'OPEN';
  }
  return 'OPEN';
}

export function computeAgeOnCutoff(dobStr, cutoffDateStr) {
  const dob = parseNormalizedDate(dobStr);
  const cutoff = parseNormalizedDate(cutoffDateStr);
  if (!dob || !cutoff) return null;

  const [by, bm, bd] = dob.split('-').map(Number);
  const [cy, cm, cd] = cutoff.split('-').map(Number);

  if (cy < by || (cy === by && cm < bm) || (cy === by && cm === bm && cd < bd)) {
    return { years: -1, months: 0, days: 0, exactYears: -1 };
  }

  let years = cy - by;
  let months = cm - bm;
  let days = cd - bd;

  if (days < 0) {
    months -= 1;
    const prevMonthDays = new Date(Date.UTC(cy, cm - 1, 0)).getUTCDate();
    days += prevMonthDays;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    years,
    months,
    days,
    exactYears: Number((years + months / 12 + days / 365.25).toFixed(4)),
  };
}
