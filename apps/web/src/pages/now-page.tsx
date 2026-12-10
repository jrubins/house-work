import { countTodoGroup } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ChevronDown, CircleCheck } from 'lucide-react';
import { EmptyState } from '@/components/page-header';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { QuickActions } from '@/features/now/quick-actions';
import { TellClaude } from '@/features/now/tell-claude';
import { TodoPanels } from '@/features/todos/todo-panels';
import { todosQueryOptions } from '@/features/todos/queries';
import { env } from '@/lib/env';
import { formatDate, todayIso } from '@/lib/format';

/** The home's front page: everyday actions, what needs the user now, and gaps to fill later. */
export function NowPage() {
  const home = useCurrentHome();
  const { data: todos } = useSuspenseQuery(todosQueryOptions(home.id));
  const editable = canEdit(home.role);
  const needsYou = countTodoGroup(todos, 'needsYou');
  const fillInLater = countTodoGroup(todos, 'fillInLater');
  const owed = {
    count: todos.projectsWithBalance.length,
    cents: todos.projectsWithBalance.reduce((total, b) => total + b.balanceCents, 0),
  };

  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-sm">{formatDate(todayIso(), 'weekday')}</p>
        <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
          {editable ? 'What would you like to do?' : home.name}
        </h1>
      </div>

      {editable ? (
        <>
          <QuickActions homeId={home.id} owed={owed} />
          <TellClaude mcpUrl={env.mcpUrl} />
        </>
      ) : null}

      <section aria-labelledby="needs-you" className="flex flex-col gap-3">
        <h2 id="needs-you" className="text-2xl font-bold tracking-tight">
          Needs you{needsYou > 0 ? ` · ${needsYou}` : ''}
        </h2>
        {needsYou === 0 ? (
          <EmptyState>
            <span className="inline-flex items-center gap-2">
              <CircleCheck aria-hidden className="size-4" />
              Nothing needs you right now: no money owed, no upkeep due.
            </span>
          </EmptyState>
        ) : (
          <TodoPanels group="needsYou" />
        )}
      </section>

      {fillInLater > 0 ? (
        <details className="group bg-card rounded-3xl border">
          <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
            <span className="flex flex-1 flex-col">
              <span className="text-base font-semibold">Fill in later · {fillInLater}</span>
              <span className="text-muted-foreground text-sm">
                Gaps in your records. Nothing here is urgent.
              </span>
            </span>
            <ChevronDown
              aria-hidden
              className="text-muted-foreground size-5 transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="flex flex-col gap-4 border-t p-3 sm:p-4">
            <TodoPanels group="fillInLater" />
          </div>
        </details>
      ) : null}
    </>
  );
}
