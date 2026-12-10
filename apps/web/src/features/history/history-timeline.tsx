import { COMPONENT_ACTION_LABELS, type ProjectSummary } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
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

/** Jobs down a vertical line, a year at a time. Each job is one line that opens into a card. */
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
              <li key={project.id} className="relative py-1">
                <JobRow homeId={homeId} project={project} />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** Big jobs keep a bigger dot on the line, so they stand out even when every row is closed. */
function Dot({ big }: { big: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'bg-primary ring-background absolute rounded-full ring-4',
        big ? 'top-[18px] -left-[30px] size-3.5' : 'top-5 -left-[28px] size-2.5',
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

/** One job: a line that opens, in place, into a card with its details and a link to the job. */
export function JobRow({ homeId, project }: { homeId: number; project: ProjectSummary }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const big = isMilestone(project);
  const where = [project.vendor?.name, project.room?.name].filter(Boolean).join(' · ');
  const date = project.dateApproximate
    ? formatWorkDate(project)
    : formatDate(project.completedOn, 'dayMonth');
  return (
    <>
      <Dot big={big} />
      <div
        className={cn(
          'rounded-2xl border border-transparent transition-colors',
          open && 'bg-card border-border rounded-3xl shadow-sm',
        )}
      >
        <button
          type="button"
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => setOpen((o) => !o)}
          className={cn(
            'grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-baseline sm:grid-cols-[4.5rem_minmax(0,1fr)_auto_auto] gap-x-3 gap-y-1 rounded-2xl px-2 py-2 text-left text-sm',
            !open && 'hover:bg-card',
          )}
        >
          <span className="text-muted-foreground hidden text-xs sm:block">{date}</span>
          <span className="min-w-0">
            <span className="text-muted-foreground block text-xs sm:hidden">{date}</span>
            <span className={cn(big ? 'font-bold' : 'font-semibold', open && 'text-base')}>
              {project.title}
            </span>
            {where && !open ? <span className="text-muted-foreground"> · {where}</span> : null}
          </span>
          <span className="flex flex-col items-end gap-0.5">
            <span className="font-bold tabular-nums">{formatMoney(project.costCents)}</span>
            <PaymentTag project={project} />
          </span>
          <ChevronDown
            aria-hidden
            className={cn('text-muted-foreground size-4 self-center', open && 'rotate-180')}
          />
        </button>
        {open ? <JobDetails id={detailsId} homeId={homeId} project={project} /> : null}
      </div>
    </>
  );
}

function JobDetails({
  id,
  homeId,
  project,
}: {
  id: string;
  homeId: number;
  project: ProjectSummary;
}) {
  const tags = [
    ...project.components.map(
      (c) => `${c.name} ${COMPONENT_ACTION_LABELS[c.action].toLowerCase()}`,
    ),
    project.warranty ? `Warranty: ${project.warranty}` : null,
    project.hasInvoice ? 'Invoice on file' : null,
  ].filter((tag) => tag !== null);
  return (
    <div
      id={id}
      className="flex flex-col gap-2.5 pt-1 pr-2 pb-4 pl-2 sm:pl-[calc(0.5rem+4.5rem+0.75rem)] text-sm"
    >
      <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
        <CategoryLabel category={project.category} className="text-foreground" />
        <span aria-hidden>·</span>
        <span>
          {[project.vendor?.name, project.room?.name].filter(Boolean).join(' · ') ||
            'No vendor or room'}
        </span>
      </p>
      {tags.length > 0 ? (
        <ul aria-label="Details" className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li key={tag} className="bg-muted rounded-xl px-2.5 py-1 text-xs">
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
      <Link
        to="/homes/$homeId/projects/$projectId"
        params={{ homeId, projectId: project.id }}
        aria-label={`Open job: ${project.title}`}
        className="text-primary inline-flex items-center gap-1 self-start font-semibold hover:underline"
      >
        Open job
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </div>
  );
}
