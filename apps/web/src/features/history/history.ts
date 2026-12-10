import { PAYMENT_METHOD_LABELS, type ProjectSummary } from '@app/shared';
import { z } from 'zod';
import { formatDate, formatMoney } from '@/lib/format';

/** The History page's URL search: which jobs to show, and a text filter. */
export const HistorySearchSchema = z.object({
  show: z.enum(['all', 'owed']).optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
});
export type HistorySearch = z.infer<typeof HistorySearchSchema>;

/** Jobs that cost this much or more get a card of their own on the timeline. */
const MILESTONE_CENTS = 100_000;

/** Not paid in full: something was paid (or $0 was entered) and it's below the total. */
export function isOwed(project: ProjectSummary): boolean {
  return (
    project.costCents !== null &&
    project.amountPaidCents !== null &&
    project.amountPaidCents < project.costCents
  );
}

/** A job worth remembering on its own: an expensive one, or one that replaced or added a thing. */
export function isMilestone(project: ProjectSummary): boolean {
  return (
    (project.costCents ?? 0) >= MILESTONE_CENTS ||
    project.components.some((c) => c.action === 'replaced' || c.action === 'installed')
  );
}

/** How the job was paid, in a few words: "$68 owed", "Paid Nov 20", "Paid · Zelle". */
export function paymentNote(project: ProjectSummary): string {
  if (isOwed(project)) {
    return `${formatMoney((project.costCents ?? 0) - (project.amountPaidCents ?? 0))} owed`;
  }
  if (project.paidOffOn) return `Paid ${formatDate(project.paidOffOn, 'dayMonth')}`;
  if (project.paymentMethod) return `Paid · ${PAYMENT_METHOD_LABELS[project.paymentMethod]}`;
  return '';
}

function matches(project: ProjectSummary, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = [
    project.title,
    project.vendor?.name,
    project.room?.name,
    project.invoiceNumber,
    ...project.components.map((c) => c.name),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

export interface HistoryYear {
  year: number;
  /** All of the year's jobs, before filtering. */
  count: number;
  spentCents: number;
  /** The year's jobs that match the filters, newest first. */
  projects: ProjectSummary[];
}

/**
 * Jobs by year, newest year first, with each year's totals. Years with no matching job are
 * dropped while a filter is on, so the page shows only what was asked for.
 */
export function historyYears(
  projects: readonly ProjectSummary[],
  search: HistorySearch,
): HistoryYear[] {
  const filtering = search.show === 'owed' || Boolean(search.q);
  const byYear = new Map<number, HistoryYear>();
  for (const project of projects) {
    const year = Number(project.completedOn.slice(0, 4));
    const entry = byYear.get(year) ?? { year, count: 0, spentCents: 0, projects: [] };
    entry.count += 1;
    entry.spentCents += project.costCents ?? 0;
    if ((search.show !== 'owed' || isOwed(project)) && (!search.q || matches(project, search.q))) {
      entry.projects.push(project);
    }
    byYear.set(year, entry);
  }
  return [...byYear.values()]
    .filter((entry) => !filtering || entry.projects.length > 0)
    .sort((a, b) => b.year - a.year)
    .map((entry) => ({
      ...entry,
      projects: entry.projects.sort(
        (a, b) => b.completedOn.localeCompare(a.completedOn) || b.id - a.id,
      ),
    }));
}
