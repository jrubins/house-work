/** Formats money for display: 685000 → "$6,850", 123456 → "$1,234.56", null → "—". */
export function formatMoney(cents: number | null): string {
  if (cents === null) return '—';
  const whole = cents % 100 === 0;
  return (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
}

const DATE_STYLES = {
  long: { year: 'numeric', month: 'short', day: 'numeric' },
  dayMonth: { month: 'short', day: 'numeric' },
  monthYear: { year: 'numeric', month: 'short' },
  weekday: { weekday: 'long', month: 'long', day: 'numeric' },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

/**
 * Formats a calendar date (YYYY-MM-DD) without time-zone drift:
 * long "Nov 14, 2026", dayMonth "Nov 14", monthYear "Nov 2026", weekday "Thursday, December 10".
 */
export function formatDate(iso: string, style: keyof typeof DATE_STYLES = 'long'): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    ...DATE_STYLES[style],
    timeZone: 'UTC',
  });
}

/** When work was done: "Nov 14, 2026", or "About Nov 2026" when the date is a best guess. */
export function formatWorkDate(work: { completedOn: string; dateApproximate: boolean }): string {
  return work.dateApproximate
    ? `About ${formatDate(work.completedOn, 'monthYear')}`
    : formatDate(work.completedOn);
}

/** Today's date as YYYY-MM-DD in the user's own time zone. */
export function todayIso(now = new Date()): string {
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

/** "1 project", "3 projects". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Initials for an avatar: "Sam Miller" → "SM", "alex" → "AL". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0]?.[0] ?? ''}${words.at(-1)?.[0] ?? ''}`.toUpperCase();
  return name.trim().slice(0, 2).toUpperCase();
}
