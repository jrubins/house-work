import { COMPONENT_ACTION_LABELS } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { CategoryLabel } from '@/components/category';
import { FormError } from '@/components/form-field';
import { PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { projectQueryOptions, useDeleteProject } from '@/features/projects/queries';
import { formatDate, formatMoney } from '@/lib/format';

const route = getRouteApi('/homes/$homeId/projects/$projectId/');

export function ProjectPage() {
  const home = useCurrentHome();
  const { projectId } = route.useParams();
  const { data: project } = useSuspenseQuery(projectQueryOptions(home.id, projectId));
  const deleteProject = useDeleteProject(home.id);
  const navigate = useNavigate();
  const [error, setError] = useState<unknown>(null);
  const lineTotal = project.lineItems.reduce((sum, item) => sum + item.amountCents, 0);

  return (
    <>
      <PageHeader
        eyebrow={
          <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
            <Link
              to="/homes/$homeId/timeline"
              params={{ homeId: home.id }}
              className="hover:underline"
            >
              Timeline
            </Link>
            <span aria-hidden>/</span>
            <CategoryLabel category={project.category} />
            {project.room ? <span>· {project.room.name}</span> : null}
          </p>
        }
        title={project.title}
        description={formatDate(project.completedOn)}
        actions={
          canEdit(home.role) ? (
            <>
              <Button variant="outline" asChild>
                <Link
                  to="/homes/$homeId/projects/$projectId/edit"
                  params={{ homeId: home.id, projectId }}
                >
                  Edit
                </Link>
              </Button>
              <Button
                variant="outline"
                className="text-destructive"
                disabled={deleteProject.isPending}
                onClick={() => {
                  if (!window.confirm(`Delete “${project.title}”? This can’t be undone.`)) return;
                  deleteProject
                    .mutateAsync(project.id)
                    .then(() =>
                      navigate({ to: '/homes/$homeId/timeline', params: { homeId: home.id } }),
                    )
                    .catch(setError);
                }}
              >
                Delete
              </Button>
            </>
          ) : null
        }
      />
      <FormError error={error} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Panel title={project.invoiceNumber ? `Invoice ${project.invoiceNumber}` : 'Cost'}>
            <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">Vendor</dt>
                <dd className="font-medium">{project.vendor?.name ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Date</dt>
                <dd className="font-medium">{formatDate(project.completedOn)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Warranty</dt>
                <dd className="font-medium">{project.warranty ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Total</dt>
                <dd className="font-heading text-xl font-semibold tabular-nums">
                  {formatMoney(project.costCents)}
                </dd>
              </div>
            </dl>
            {project.lineItems.length > 0 ? (
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full min-w-[28rem] text-sm">
                  <caption className="sr-only">Invoice line items</caption>
                  <thead className="bg-muted text-left">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Item
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">
                        Qty
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.lineItems.map((item) => (
                      <tr key={item.id} className="border-t">
                        <td className="px-3 py-2">{item.description}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{item.quantity ?? ''}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatMoney(item.amountCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t font-semibold">
                      <td colSpan={2} className="px-3 py-2 text-right">
                        Line items
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(lineTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : null}
          </Panel>

          {project.notes ? (
            <Panel title="Notes">
              <p className="text-sm leading-relaxed whitespace-pre-line">{project.notes}</p>
            </Panel>
          ) : null}
        </div>

        <Panel title="Components">
          {project.components.length === 0 ? (
            <p className="text-muted-foreground text-sm">No components recorded for this work.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {project.components.map((component) => (
                <li key={component.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link
                    to="/homes/$homeId/components/$componentId"
                    params={{ homeId: home.id, componentId: component.id }}
                    className="text-link font-medium hover:underline"
                  >
                    {component.name}
                  </Link>
                  <span className="text-muted-foreground">
                    {COMPONENT_ACTION_LABELS[component.action]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
