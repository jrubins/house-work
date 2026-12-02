import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { CategoryDot } from '@/components/category';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { formatAge } from '@/features/home-components/lifespan';
import { LifespanBar } from '@/features/home-components/lifespan-bar';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { summaryQueryOptions } from '@/features/summary/queries';
import { SpendByYearChart } from '@/features/summary/spend-by-year-chart';
import { StatTiles } from '@/features/summary/stat-tiles';
import { formatDate, formatMoney } from '@/lib/format';

export function OverviewPage() {
  const home = useCurrentHome();
  const { data: summary } = useSuspenseQuery(summaryQueryOptions(home.id));
  const homeId = home.id;

  const logWork = canEdit(home.role) ? (
    <Button asChild>
      <Link to="/homes/$homeId/projects/new" params={{ homeId }}>
        <Plus aria-hidden />
        Log work
      </Link>
    </Button>
  ) : null;

  return (
    <>
      <PageHeader
        title={home.name}
        description={[home.address, home.yearBuilt ? `Built ${home.yearBuilt}` : null]
          .filter(Boolean)
          .join(' · ')}
        actions={logWork}
      />

      {summary.projectCount === 0 && summary.componentCount === 0 ? (
        <EmptyState action={logWork}>
          Nothing logged yet. Log the most recent work you remember, or add the big components
          (water heater, furnace, roof) to start tracking their age.
        </EmptyState>
      ) : (
        <>
          <StatTiles summary={summary} />

          <Panel
            title="Spending by year"
            action={
              <Link
                to="/homes/$homeId/timeline"
                params={{ homeId }}
                className="text-link text-sm font-semibold hover:underline"
              >
                Open the timeline →
              </Link>
            }
          >
            <SpendByYearChart data={summary.spendByYear} />
          </Panel>

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <Panel title="Recent work">
              {summary.recentProjects.length === 0 ? (
                <p className="text-muted-foreground text-sm">No work logged yet.</p>
              ) : (
                <ul className="-mx-2 flex flex-col">
                  {summary.recentProjects.map((project) => (
                    <li key={project.id}>
                      <Link
                        to="/homes/$homeId/projects/$projectId"
                        params={{ homeId, projectId: project.id }}
                        className="hover:bg-muted grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-2.5"
                      >
                        <span className="text-muted-foreground text-xs">
                          {formatDate(project.completedOn, 'monthYear')}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-semibold">{project.title}</span>
                          <span className="text-muted-foreground flex items-center gap-1.5 truncate text-xs">
                            <CategoryDot category={project.category} />
                            {[project.room?.name, project.vendor?.name]
                              .filter(Boolean)
                              .join(' · ') || 'No room or vendor'}
                          </span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums">
                          {formatMoney(project.costCents)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Wearing out">
              {summary.lifespans.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Add an install date and expected life to components to see how worn they are.
                </p>
              ) : (
                <ul className="flex flex-col gap-4">
                  {summary.lifespans.map((item) => (
                    <li key={item.componentId} className="flex flex-col gap-1.5">
                      <p className="flex justify-between gap-2 text-sm">
                        <Link
                          to="/homes/$homeId/components/$componentId"
                          params={{ homeId, componentId: item.componentId }}
                          className="font-semibold hover:underline"
                        >
                          {item.name}
                        </Link>
                        <span className="text-muted-foreground text-xs">
                          {formatAge(item.ageYears)} of ~{item.expectedLifeYears}
                        </span>
                      </p>
                      <LifespanBar percentUsed={item.percentUsed} label={`${item.name} age`} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
