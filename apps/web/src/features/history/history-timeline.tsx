import { COMPONENT_ACTION_LABELS, type ProjectSummary } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { CategoryLabel } from '@/components/category';
import { formatDate, formatMoney, formatWorkDate, plural } from '@/lib/format';
import { isMilestone, isOwed, paymentNote, type HistoryYear } from './history';

/** The years down the side: a jump link to each, with its count and spending. */
export function YearRail({ years }: { years: readonly HistoryYear[] }) {
  return (
    <nav
      aria-label="Years"
      className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible"
    >
      {years.map((y) => (
        <a
          key={y.year}
          href={`#year-${y.year}`}
          className="hover:bg-card flex shrink-0 flex-col rounded-2xl px-3 py-2 lg:shrink"
        >
          <span className="font-heading text-lg font-bold">{y.year}</span>
          <span className="text-muted-foreground text-xs">
            {plural(y.count, 'job')} · {formatMoney(y.spentCents)}
          </span>
        </a>
      ))}
    </nav>
  );
}

/** Jobs down a vertical line, a year at a time; big jobs get a card of their own. */
export function HistoryTimeline({
  homeId,
  years,
}: {
  homeId: number;
  years: readonly HistoryYear[];
}) {
  return (
    <div className="flex flex-col gap-8">
      {years.map((y) => (
        <section
          key={y.year}
          id={`year-${y.year}`}
          aria-labelledby={`year-${y.year}-title`}
          className="relative scroll-mt-24 pl-8"
        >
          <span aria-hidden className="bg-border absolute top-3 bottom-0 left-[11px] w-0.5" />
          <h2
            id={`year-${y.year}-title`}
            className="text-primary mb-2 text-4xl font-bold tracking-tight"
          >
            {y.year}
          </h2>
          <ol className="flex flex-col">
            {y.projects.map((project) => (
              <li key={project.id} className="relative py-2">
                {isMilestone(project) ? (
                  <MilestoneCard homeId={homeId} project={project} />
                ) : (
                  <JobLine homeId={homeId} project={project} />
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function Dot({ big }: { big: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'bg-primary ring-background absolute rounded-full ring-4',
        big ? 'top-6 -left-[30px] size-3.5' : 'top-4 -left-[28px] size-2.5',
      )}
    />
  );
}

function PaymentTag({ project }: { project: ProjectSummary }) {
  const note = paymentNote(project);
  if (!note) return null;
  return isOwed(project) ? (
    <span className="bg-owed-soft text-owed rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap">
      {note}
    </span>
  ) : (
    <span className="text-muted-foreground text-xs whitespace-nowrap">{note}</span>
  );
}

function JobLine({ homeId, project }: { homeId: number; project: ProjectSummary }) {
  const where = [project.vendor?.name, project.room?.name].filter(Boolean).join(' · ');
  return (
    <>
      <Dot big={false} />
      <Link
        to="/homes/$homeId/projects/$projectId"
        params={{ homeId, projectId: project.id }}
        className="hover:bg-card grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 rounded-2xl px-2 py-1.5 text-sm"
      >
        <span className="text-muted-foreground text-xs">
          {project.dateApproximate
            ? formatWorkDate(project)
            : formatDate(project.completedOn, 'dayMonth')}
        </span>
        <span className="min-w-0">
          <span className="font-semibold">{project.title}</span>
          {where ? <span className="text-muted-foreground"> · {where}</span> : null}
        </span>
        <span className="flex flex-col items-end gap-0.5">
          <span className="font-bold tabular-nums">{formatMoney(project.costCents)}</span>
          <PaymentTag project={project} />
        </span>
      </Link>
    </>
  );
}

function MilestoneCard({ homeId, project }: { homeId: number; project: ProjectSummary }) {
  const things = project.components.map(
    (c) => `${c.name} ${COMPONENT_ACTION_LABELS[c.action].toLowerCase()}`,
  );
  return (
    <>
      <Dot big />
      <Link
        to="/homes/$homeId/projects/$projectId"
        params={{ homeId, projectId: project.id }}
        className="bg-card hover:border-primary flex flex-col gap-2 rounded-3xl border p-4 transition-shadow hover:shadow-md sm:p-5"
      >
        <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
          <span>{formatWorkDate(project)}</span>
          <CategoryLabel category={project.category} />
        </span>
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-heading text-xl font-bold">{project.title}</span>
          <span className="text-lg font-bold tabular-nums">{formatMoney(project.costCents)}</span>
        </span>
        <span className="text-muted-foreground text-sm">
          {[project.vendor?.name, project.room?.name].filter(Boolean).join(' · ') ||
            'No vendor or room'}
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <PaymentTag project={project} />
          {[
            ...things,
            project.warranty ? `Warranty: ${project.warranty}` : null,
            project.hasInvoice ? 'Invoice on file' : null,
          ]
            .filter(Boolean)
            .map((tag) => (
              <span key={tag} className="bg-muted rounded-xl px-2.5 py-1 text-xs">
                {tag}
              </span>
            ))}
        </span>
      </Link>
    </>
  );
}
