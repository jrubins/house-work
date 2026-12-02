import { countTodos } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { CircleCheck } from 'lucide-react';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { ComponentModelRow } from '@/features/todos/component-model-row';
import { ProjectInvoiceRow } from '@/features/todos/project-invoice-row';
import {
  todosQueryOptions,
  useSetComponentModel,
  useSetProjectInvoice,
} from '@/features/todos/queries';
import { formatDate, formatMoney, plural } from '@/lib/format';

export function TodosPage() {
  const home = useCurrentHome();
  const { data: todos } = useSuspenseQuery(todosQueryOptions(home.id));
  const setModel = useSetComponentModel(home.id);
  const setInvoice = useSetProjectInvoice(home.id);
  const editable = canEdit(home.role);
  const {
    componentsWithoutModel: components,
    projectsWithoutInvoice: projects,
    projectsWithMismatchedTotals: mismatched,
    projectsWithBalance: balances,
  } = todos;

  return (
    <>
      <PageHeader
        title="To do"
        description="Fill these in so every component can be looked up and every job has its invoice."
      />
      {countTodos(todos) === 0 ? (
        <EmptyState>
          <span className="inline-flex items-center gap-2">
            <CircleCheck aria-hidden className="size-4" />
            All caught up: every component has a model number and every job has its invoice and adds
            up.
          </span>
        </EmptyState>
      ) : null}

      {projects.length > 0 ? (
        <Panel title={`Invoices to file (${projects.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Paste where each invoice is kept (its Google Drive link), or mark the job as having no
            invoice when the contractor didn’t give one.
          </p>
          {editable ? (
            <ul className="divide-y">
              {projects.map((project) => (
                <ProjectInvoiceRow
                  key={project.id}
                  homeId={home.id}
                  project={project}
                  onSave={(input) => setInvoice.mutateAsync({ id: project.id, input })}
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm">{plural(projects.length, 'job')} without an invoice.</p>
          )}
        </Panel>
      ) : null}

      {mismatched.length > 0 ? (
        <Panel title={`Totals to check (${mismatched.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            These jobs’ line items don’t add up to their total: a line may be missing, or a
            discount, tax or fee was entered as the wrong kind.
          </p>
          <ul className="divide-y">
            {mismatched.map(({ project, lineItemsTotalCents }) => (
              <li key={project.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link
                    to="/homes/$homeId/projects/$projectId"
                    params={{ homeId: home.id, projectId: project.id }}
                    className="truncate font-semibold hover:underline"
                  >
                    {project.title}
                  </Link>
                  <span className="text-muted-foreground text-xs">
                    {formatDate(project.completedOn)}
                    {project.vendor ? ` · ${project.vendor.name}` : ''}
                  </span>
                </span>
                <span className="text-sm tabular-nums">
                  Lines {formatMoney(lineItemsTotalCents)} · total {formatMoney(project.costCents)}
                </span>
                {editable ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link
                      to="/homes/$homeId/projects/$projectId/edit"
                      params={{ homeId: home.id, projectId: project.id }}
                      aria-label={`Fix ${project.title}`}
                    >
                      Fix
                    </Link>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {balances.length > 0 ? (
        <Panel title={`Balances owed (${balances.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Jobs paid in part. When the rest is paid, update the amount paid on the job.
          </p>
          <ul className="divide-y">
            {balances.map(({ project, balanceCents }) => (
              <li key={project.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link
                    to="/homes/$homeId/projects/$projectId"
                    params={{ homeId: home.id, projectId: project.id }}
                    className="truncate font-semibold hover:underline"
                  >
                    {project.title}
                  </Link>
                  <span className="text-muted-foreground text-xs">
                    {formatDate(project.completedOn)}
                    {project.vendor ? ` · ${project.vendor.name}` : ''}
                  </span>
                </span>
                <span className="text-sm tabular-nums">
                  {formatMoney(balanceCents)} of {formatMoney(project.costCents)} owed
                </span>
                {editable ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link
                      to="/homes/$homeId/projects/$projectId/edit"
                      params={{ homeId: home.id, projectId: project.id }}
                      aria-label={`Update payment for ${project.title}`}
                    >
                      Update
                    </Link>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {components.length > 0 ? (
        <Panel title={`Model numbers to add (${components.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            The model number is on the unit’s rating label or in its manual, and lets you look up
            parts, manuals and recalls.
          </p>
          {editable ? (
            <ul className="divide-y">
              {components.map((component) => (
                <ComponentModelRow
                  key={component.id}
                  homeId={home.id}
                  component={component}
                  onSave={(input) => setModel.mutateAsync({ id: component.id, input })}
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm">
              {plural(components.length, 'component')} without a model number.
            </p>
          )}
        </Panel>
      ) : null}
    </>
  );
}
