export function formatDateTimeInZone(isoString: string, timeZone?: string): string {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timeZone || undefined,
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return new Date(isoString).toLocaleString();
  }
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return '—';
  try {
    const d = dateString.includes('T') ? new Date(dateString) : new Date(`${dateString}T00:00:00`);
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(d);
  } catch {
    return dateString;
  }
}

export function formatSalaryRange(
  min: number | null,
  max: number | null,
  currency = 'USD',
  payPeriod = 'ANNUAL'
): string {
  if (min == null && max == null) return 'Not specified';
  const fmt = (n: number) => {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(n);
    } catch {
      return `${currency} ${n.toLocaleString()}`;
    }
  };
  const suffix =
    payPeriod === 'ANNUAL'
      ? '/yr'
      : payPeriod === 'MONTHLY'
        ? '/mo'
        : payPeriod === 'HOURLY'
          ? '/hr'
          : payPeriod === 'WEEKLY'
            ? '/wk'
            : '/day';
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)} ${suffix}`;
  if (min != null) return `${fmt(min)}+ ${suffix}`;
  return `Up to ${fmt(max!)} ${suffix}`;
}

export function formatEnumLabel(value: string): string {
  return value
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
}

export function toLocalDateTimeInputValue(isoString?: string | null): string {
  const d = isoString ? new Date(isoString) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getZonedDateParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const num = (type: string) => Number(parts.find((p) => p.type === type)?.value || '0');
  const rawHour = num('hour');
  return {
    year: num('year'),
    month: num('month'),
    day: num('day'),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: num('minute'),
  };
}

/**
 * Formats an ISO UTC timestamp (or default +24h) as a `YYYY-MM-DDTHH:mm` value
 * expressed in the specified IANA time zone (for `datetime-local` inputs).
 */
export function formatDateTimeInputInZone(isoString: string | null | undefined, timeZone: string): string {
  const date = isoString ? new Date(isoString) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  try {
    const p = getZonedDateParts(date, timeZone);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
  } catch {
    return toLocalDateTimeInputValue(isoString);
  }
}

/**
 * Converts a `YYYY-MM-DDTHH:mm` wall-clock string interpreted in `timeZone`
 * into a canonical UTC ISO-8601 instant string.
 */
export function zonedDateTimeInputToUtcIso(dateTimeInput: string, timeZone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(dateTimeInput.trim());
  if (!match) {
    return new Date(dateTimeInput).toISOString();
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] || '0');

  try {
    const targetWallUtc = Date.UTC(year, month - 1, day, hour, minute, second);
    const computeOffset = (utcMs: number) => {
      const zp = getZonedDateParts(new Date(utcMs), timeZone);
      const zonedAsUtc = Date.UTC(zp.year, zp.month - 1, zp.day, zp.hour, zp.minute, second);
      return zonedAsUtc - utcMs;
    };
    const offset1 = computeOffset(targetWallUtc);
    const pass1 = targetWallUtc - offset1;
    const offset2 = computeOffset(pass1);
    return new Date(targetWallUtc - offset2).toISOString();
  } catch {
    return new Date(dateTimeInput).toISOString();
  }
}

export const COMMON_TIME_ZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];
