const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** [6,7,8,9,10] to "Jun–Oct", [1,3] to "Jan, Mar", [] to "every month". */
export function monthsText(months: readonly number[]): string {
  if (months.length === 0) return 'every month';
  const sorted = [...months].sort((a, b) => a - b);
  const consecutive = sorted.every((m, i) => i === 0 || m === (sorted[i - 1] ?? 0) + 1);
  const name = (m: number) => NAMES[m - 1] ?? String(m);
  if (consecutive && sorted.length > 2) {
    return `${name(sorted[0] ?? 1)}–${name(sorted.at(-1) ?? 12)}`;
  }
  return sorted.map(name).join(', ');
}

/** "2026-06" to "Jun 2026". */
export const monthLabel = (month: string) =>
  `${NAMES[Number(month.slice(5, 7)) - 1] ?? month.slice(5, 7)} ${month.slice(0, 4)}`;
