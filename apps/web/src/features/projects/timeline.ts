import { CATEGORY_LABELS, CategorySchema, type ProjectSummary } from '@app/shared';
import { z } from 'zod';

export const TIMELINE_VIEWS = ['year', 'room', 'category'] as const;
export type TimelineView = (typeof TIMELINE_VIEWS)[number];

export const TIMELINE_VIEW_LABELS: Record<TimelineView, string> = {
  year: 'By year',
  room: 'By room',
  category: 'By category',
};

/** The timeline's URL search params: how to group, and what to show. Bad values fall back. */
export const TimelineSearchSchema = z.object({
  view: z.enum(TIMELINE_VIEWS).optional().catch(undefined),
  category: CategorySchema.optional().catch(undefined),
  room: z.coerce.number().int().positive().optional().catch(undefined),
});
export type TimelineSearch = z.infer<typeof TimelineSearchSchema>;

export interface TimelineGroup {
  key: string;
  label: string;
  totalCents: number;
  projects: ProjectSummary[];
}

/** Projects matching the category and room filters. */
export function filterProjects(projects: readonly ProjectSummary[], search: TimelineSearch) {
  return projects.filter(
    (p) =>
      (!search.category || p.category === search.category) &&
      (!search.room || p.room?.id === search.room),
  );
}

/**
 * Groups projects (already newest first) for the timeline. Years run newest first; rooms and
 * categories run from the most spent to the least, with "No room" last.
 */
export function groupProjects(
  projects: readonly ProjectSummary[],
  view: TimelineView,
): TimelineGroup[] {
  const groups = new Map<string, TimelineGroup>();
  for (const project of projects) {
    const [key, label] =
      view === 'year'
        ? [project.completedOn.slice(0, 4), project.completedOn.slice(0, 4)]
        : view === 'room'
          ? [project.room ? `room-${project.room.id}` : 'no-room', project.room?.name ?? 'No room']
          : [project.category, CATEGORY_LABELS[project.category]];
    const group = groups.get(key) ?? { key, label, totalCents: 0, projects: [] };
    group.totalCents += project.costCents ?? 0;
    group.projects.push(project);
    groups.set(key, group);
  }
  const list = [...groups.values()];
  if (view === 'year') return list.toSorted((a, b) => b.key.localeCompare(a.key));
  return list.toSorted(
    (a, b) =>
      Number(a.key === 'no-room') - Number(b.key === 'no-room') ||
      b.totalCents - a.totalCents ||
      a.label.localeCompare(b.label),
  );
}
