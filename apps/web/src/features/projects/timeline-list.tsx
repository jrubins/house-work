import { categoryColor } from '@/lib/categories';
import { formatMoney, plural } from '@/lib/format';
import { ProjectCard } from './project-card';
import type { TimelineGroup } from './timeline';

/** Groups of projects down a vertical line, each marked with its category's colour. */
export function TimelineList({
  homeId,
  groups,
}: {
  homeId: number;
  groups: readonly TimelineGroup[];
}) {
  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <section
          key={group.key}
          aria-label={group.label}
          className="grid gap-x-6 gap-y-2 md:grid-cols-[9rem_minmax(0,1fr)]"
        >
          <div className="flex flex-row items-baseline gap-3 md:flex-col md:gap-1 md:pt-3">
            <h2 className="text-xl leading-tight font-semibold">{group.label}</h2>
            <p className="text-muted-foreground text-xs">
              {formatMoney(group.totalCents)} · {plural(group.projects.length, 'project')}
            </p>
          </div>
          <ol className="border-border flex flex-col gap-3 border-l-2 py-2 pl-6">
            {group.projects.map((project) => (
              <li key={project.id} className="relative">
                <span
                  aria-hidden
                  className="border-background absolute top-5 -left-[33px] size-3.5 rounded-full border-[3px]"
                  style={{ backgroundColor: categoryColor(project.category) }}
                />
                <ProjectCard homeId={homeId} project={project} />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
