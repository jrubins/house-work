import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { Plus, Search } from 'lucide-react';
import { EmptyState, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { historyYears } from '@/features/history/history';
import { HistoryTimeline, YearRail } from '@/features/history/history-timeline';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { projectsQueryOptions } from '@/features/projects/queries';
import { summaryQueryOptions } from '@/features/summary/queries';
import { SpendByYearChart } from '@/features/summary/spend-by-year-chart';

const route = getRouteApi('/homes/$homeId/history');

/** Every job done on the home, a year at a time, with a text search and an "owed" filter. */
export function HistoryPage() {
  const home = useCurrentHome();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const { data: projects } = useSuspenseQuery(projectsQueryOptions(home.id));
  const { data: summary } = useSuspenseQuery(summaryQueryOptions(home.id));
  const all = historyYears(projects, {});
  const shown = historyYears(projects, search);
  const show = search.show ?? 'all';

  const logWork = canEdit(home.role) ? (
    <Button asChild>
      <Link to="/homes/$homeId/projects/new" params={{ homeId: home.id }}>
        <Plus aria-hidden />
        Log a job
      </Link>
    </Button>
  ) : null;

  return (
    <>
      <PageHeader
        title="History"
        description="Every repair, replacement and upgrade, a year at a time."
        actions={projects.length > 0 ? logWork : null}
      />
      {projects.length === 0 ? (
        <EmptyState action={logWork}>
          No work logged yet. Start with the most recent job.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <label className="bg-card text-muted-foreground flex h-10 min-w-0 flex-1 basis-64 items-center gap-2 rounded-full border px-4">
              <Search aria-hidden className="size-4 shrink-0" />
              <input
                type="search"
                aria-label="Search history"
                placeholder="Search a job, vendor, room or invoice number"
                defaultValue={search.q ?? ''}
                onChange={(event) =>
                  void navigate({
                    search: (prev) => ({ ...prev, q: event.target.value || undefined }),
                    replace: true,
                  })
                }
                className="text-foreground min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
            <div role="group" aria-label="Show" className="flex gap-1.5">
              {(['all', 'owed'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={show === value}
                  onClick={() =>
                    void navigate({
                      search: (prev) => ({ ...prev, show: value === 'all' ? undefined : value }),
                      replace: true,
                    })
                  }
                  className={cn(
                    'h-9 rounded-full border px-4 text-sm font-semibold',
                    show === value
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'bg-card hover:bg-muted',
                  )}
                >
                  {value === 'all' ? 'All jobs' : 'Owed'}
                </button>
              ))}
            </div>
          </div>

          <details className="group bg-card rounded-3xl border">
            <summary className="cursor-pointer px-5 py-3 text-sm font-semibold">
              Spending by year
            </summary>
            <div className="border-t px-5 py-4">
              <SpendByYearChart data={summary.spendByYear} />
            </div>
          </details>

          <div className="grid items-start gap-6 lg:grid-cols-[8.5rem_minmax(0,1fr)]">
            <div className="lg:sticky lg:top-24">
              <YearRail years={all} />
            </div>
            {shown.length === 0 ? (
              <EmptyState>
                {show === 'owed' && !search.q
                  ? 'Nothing owed: every job is paid.'
                  : 'No jobs match this search.'}
              </EmptyState>
            ) : (
              <HistoryTimeline homeId={home.id} years={shown} />
            )}
          </div>
        </>
      )}
    </>
  );
}
