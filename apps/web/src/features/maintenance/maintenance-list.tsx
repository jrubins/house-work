import type { MaintenanceTask } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { formatDate, plural } from '@/lib/format';

interface MaintenanceListProps {
  homeId: number;
  tasks: readonly MaintenanceTask[];
  /** Today's date (YYYY-MM-DD), to tell what's overdue. */
  today: string;
  /** Show which component each task is for (off on a component's own page). */
  showComponent?: boolean;
  onDone?: (task: MaintenanceTask) => void;
  onDelete?: (task: MaintenanceTask) => void;
}

const every = (months: number) =>
  months === 12
    ? 'Every year'
    : months % 12 === 0
      ? `Every ${months / 12} years`
      : `Every ${plural(months, 'month')}`;

/** Recurring upkeep with when each is due, and a button to record it as done. */
export function MaintenanceList({
  homeId,
  tasks,
  today,
  showComponent = false,
  onDone,
  onDelete,
}: MaintenanceListProps) {
  return (
    <ul className="divide-y">
      {tasks.map((task) => {
        const overdue = task.dueOn === null || task.dueOn < today;
        return (
          <li key={task.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{task.title}</span>
              <span className="text-muted-foreground text-xs">
                {every(task.intervalMonths)}
                {task.lastDoneOn ? ` · last done ${formatDate(task.lastDoneOn)}` : ''}
                {showComponent && task.component ? (
                  <>
                    {' · '}
                    <Link
                      to="/homes/$homeId/components/$componentId"
                      params={{ homeId, componentId: task.component.id }}
                      className="text-link underline underline-offset-2"
                    >
                      {task.component.name}
                    </Link>
                  </>
                ) : null}
              </span>
            </span>
            <span className={cn('text-sm', overdue && 'text-worn-foreground font-medium')}>
              {task.dueOn === null
                ? 'Never done'
                : `${overdue ? 'Was due' : 'Due'} ${formatDate(task.dueOn)}`}
            </span>
            {onDone ? (
              <Button
                variant="outline"
                size="sm"
                aria-label={`Done: ${task.title}`}
                onClick={() => onDone(task)}
              >
                Done
              </Button>
            ) : null}
            {onDelete ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                aria-label={`Delete ${task.title}`}
                onClick={() => onDelete(task)}
              >
                Delete
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
