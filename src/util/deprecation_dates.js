// Dates for the `deprecations-have-not-expired` rule. All dates are calendar
// dates (YYYY-MM-DD) handled as UTC midnight, so the result does not depend on
// the time zone the linter runs in.

const DAY_MS = 24 * 60 * 60 * 1000;

// Returns a Date for a valid YYYY-MM-DD calendar date, or null. Rejects dates
// such as 2025-02-30 that JavaScript would silently roll over.
export function parseIsoDate(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) {
    return null;
  }

  const [year, month, day] = [match[1], match[2], match[3]].map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

export function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

export function startOfDay(timestamp) {
  const date = new Date(timestamp);
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
}

export function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

export function daysBetween(from, to) {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

// The `referenceDate` rule option: the date deprecations are compared against.
//
//   (not set) | "today"   today, in UTC
//   "2026-01-31"          a fixed date, handy for reproducible runs
//   "+14 days"            look ahead, so deprecations due within the next 14
//                         days are reported before they expire. Also "+2 weeks",
//                         "today+7d", "now+7days".
//
// Returns `{ date }`, or `{ error }` with a message for an unusable value.
export function resolveReferenceDate(option, today) {
  if (option === undefined || option === null || option === '') {
    return { date: today };
  }

  if (typeof option !== 'string') {
    return { error: 'must be a string' };
  }

  const text = option.trim();

  if (/^(today|now)$/i.test(text)) {
    return { date: today };
  }

  const relative = /^(?:today|now)?\s*\+\s*(\d+)\s*(d|days?|w|weeks?)$/i.exec(
    text
  );
  if (relative) {
    const amount = Number(relative[1]);
    const days = /^w/i.test(relative[2]) ? amount * 7 : amount;
    return { date: addDays(today, days) };
  }

  const absolute = parseIsoDate(text);
  if (absolute) {
    return { date: absolute };
  }

  return {
    error: `"${option}" is not a YYYY-MM-DD date, "today", or a look-ahead such as "+14 days"`,
  };
}

const DATE_PATTERN = '(\\d{4}-\\d{2}-\\d{2})(?!\\d)';

// Finds a removal date in text: the reason of a `@deprecated` directive, or a
// comment next to the deprecated definition. Only dates that are introduced by
// a word such as "removed", "removal", "sunset", "until" or "expires" count, so
// a date that merely appears in the text, like "Replaced on 2020-01-01", is not
// mistaken for one.
//
//   "Use `name` instead. Will be removed on 2025-03-01."
//   "Removal date: 2025-03-01"
//   "Sunset 2025-03-01"
//   "Available until 2025-03-01"
//
// Returns `{ raw, date }` where `date` is null when the text looks like a date
// but is not a real calendar date, or `null` when there is no date.
export function findRemovalDate(text) {
  const pattern = new RegExp(
    '\\b(?:remov(?:e|es|ed|al)|sunsets?|sunsetting|expires?|expiry|until|delete[ds]?|deletion)\\b' +
      '(?:\\s+(?:on|by|in|at|before|after|date|is|planned|scheduled|expected))*' +
      '\\s*[:\\-–]?\\s*' +
      DATE_PATTERN,
    'i'
  );

  const match = pattern.exec(text || '');
  if (!match) {
    return null;
  }

  return { raw: match[1], date: parseIsoDate(match[1]) };
}
