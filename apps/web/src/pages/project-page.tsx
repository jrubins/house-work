import {
  COMPONENT_ACTION_LABELS,
  LINE_ITEM_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
  TAX_TREATMENT_LABELS,
  WARRANTY_KIND_LABELS,
  type ProjectDetail,
} from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { ExternalLink, FileText, FileX, KeyRound, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { CategoryLabel } from '@/components/category';
import { FormError } from '@/components/form-field';
import { PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { AttachmentForm } from '@/features/attachments/attachment-form';
import { AttachmentList } from '@/features/attachments/attachment-list';
import { useAddAttachments, useDeleteAttachment } from '@/features/attachments/queries';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { PaymentForm } from '@/features/payments/payment-form';
import { PaymentList } from '@/features/payments/payment-list';
import { useAddPayments, useDeletePayment } from '@/features/payments/queries';
import { projectQueryOptions, useDeleteProject } from '@/features/projects/queries';
import { formatDate, formatMoney, formatWorkDate, plural, todayIso } from '@/lib/format';

const route = getRouteApi('/homes/$homeId/projects/$projectId/');

export function ProjectPage() {
  const home = useCurrentHome();
  const { projectId } = route.useParams();
  const { data: project } = useSuspenseQuery(projectQueryOptions(home.id, projectId));
  const deleteProject = useDeleteProject(home.id);
  const navigate = useNavigate();
  const [error, setError] = useState<unknown>(null);
  const lineTotal = project.lineItems.reduce((sum, item) => sum + item.amountCents, 0);
  const editable = canEdit(home.role);
  const [addingPayment, setAddingPayment] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const addAttachments = useAddAttachments(home.id, project.id);
  const deleteAttachment = useDeleteAttachment(home.id, project.id);
  const addPayments = useAddPayments(home.id);
  const deletePayment = useDeletePayment(home.id);

  return (
    <>
      <PageHeader
        eyebrow={
          <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
            <Link
              to="/homes/$homeId/history"
              params={{ homeId: home.id }}
              className="hover:underline"
            >
              History
            </Link>
            <span aria-hidden>/</span>
            <CategoryLabel category={project.category} />
            {project.room ? <span>· {project.room.name}</span> : null}
          </p>
        }
        title={project.title}
        description={formatWorkDate(project)}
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
                      navigate({ to: '/homes/$homeId/history', params: { homeId: home.id } }),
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
                <dd className="font-medium">{formatWorkDate(project)}</dd>
                {project.invoiceDate && project.invoiceDate !== project.completedOn ? (
                  <dd className="text-muted-foreground text-xs">
                    Invoiced {formatDate(project.invoiceDate)}
                  </dd>
                ) : null}
              </div>
              <div>
                <dt className="text-muted-foreground">Warranty</dt>
                <dd className="font-medium">
                  {project.warranty ??
                    (project.warranties.length > 0
                      ? plural(project.warranties.length, 'warranty', 'warranties')
                      : '—')}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Total</dt>
                <dd className="font-heading text-xl font-semibold tabular-nums">
                  {formatMoney(project.costCents)}
                </dd>
                {project.costEstimated ? (
                  <dd className="text-muted-foreground text-xs">Estimated</dd>
                ) : null}
              </div>
            </dl>
            {project.homeUse === 'rental' ? (
              <p className="text-sm">
                <KeyRound
                  aria-hidden
                  className="text-primary mr-1.5 inline size-4 align-text-bottom"
                />
                Done while the home was rented
                {project.taxTreatment
                  ? ` · ${TAX_TREATMENT_LABELS[project.taxTreatment].toLowerCase()}`
                  : ' · not yet marked repair or improvement'}
              </p>
            ) : null}
            {project.servicePlan ? (
              <p className="text-sm">
                <ShieldCheck
                  aria-hidden
                  className="text-primary mr-1.5 inline size-4 align-text-bottom"
                />
                Member job under{' '}
                <Link
                  to="/homes/$homeId/plans"
                  params={{ homeId: home.id }}
                  className="text-link underline underline-offset-2"
                >
                  {project.servicePlan.name}
                </Link>
                {project.planVisit ? ' · used an included visit' : ''}
              </p>
            ) : null}
            <InvoiceStatus homeId={home.id} project={project} />
            <PaymentStatus project={project} />
            {project.warnings.map((warning) => (
              <p
                key={warning}
                role="note"
                className="bg-ageing/10 text-foreground flex items-start gap-2 rounded-md px-3 py-2 text-sm"
              >
                <TriangleAlert aria-hidden className="text-ageing mt-0.5 size-4 shrink-0" />
                {warning}
              </p>
            ))}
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
                        <td className="px-3 py-2">
                          {item.kind !== 'item' ? (
                            <span className="text-muted-foreground mr-1.5 text-xs font-semibold uppercase">
                              {LINE_ITEM_KIND_LABELS[item.kind]}
                            </span>
                          ) : null}
                          {item.description}
                        </td>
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

          <Panel
            title="Attachments"
            action={
              editable && !attaching ? (
                <Button variant="outline" size="sm" onClick={() => setAttaching(true)}>
                  Attach a file
                </Button>
              ) : null
            }
          >
            {attaching ? (
              <AttachmentForm
                onSubmit={async (attachment) => {
                  await addAttachments.mutateAsync({ attachments: [attachment] });
                  setAttaching(false);
                }}
                onCancel={() => setAttaching(false)}
              />
            ) : null}
            {project.attachments.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No files attached. Add links to the invoice, quotes, receipts, photos or manuals.
              </p>
            ) : (
              <AttachmentList
                attachments={project.attachments}
                onDelete={
                  editable
                    ? (attachment) => {
                        if (window.confirm(`Remove “${attachment.name}” from this job?`))
                          deleteAttachment.mutate(attachment.id);
                      }
                    : undefined
                }
              />
            )}
          </Panel>
          <Panel
            title="Payments"
            action={
              editable && !addingPayment ? (
                <Button variant="outline" size="sm" onClick={() => setAddingPayment(true)}>
                  Add payment
                </Button>
              ) : null
            }
          >
            {addingPayment ? (
              <PaymentForm
                projectId={project.id}
                today={todayIso()}
                onSubmit={async (payment) => {
                  // An entry typed in by hand is never skipped as a duplicate.
                  await addPayments.mutateAsync({
                    payments: [{ ...payment, vendorName: null }],
                    allowDuplicate: true,
                  });
                  setAddingPayment(false);
                }}
                onCancel={() => setAddingPayment(false)}
              />
            ) : null}
            {project.payments.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No payments recorded. Add each installment with its date, method and reference.
              </p>
            ) : (
              <PaymentList
                payments={project.payments}
                onDelete={
                  editable
                    ? (payment) => {
                        if (window.confirm('Delete this payment?'))
                          deletePayment.mutate(payment.id);
                      }
                    : undefined
                }
              />
            )}
          </Panel>
          {project.notes ? (
            <Panel title="Notes">
              <p className="text-sm leading-relaxed whitespace-pre-line">{project.notes}</p>
            </Panel>
          ) : null}
        </div>

        <div className="flex flex-col gap-6">
          <Panel title="Components">
            {project.components.length === 0 ? (
              <p className="text-muted-foreground text-sm">No components recorded for this work.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {project.components.map((component) => (
                  <li
                    key={component.id}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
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
          <Panel title="Warranties">
            {project.warranties.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                {project.warranty ?? 'No warranties recorded.'}
              </p>
            ) : (
              <ul className="flex flex-col gap-3 text-sm">
                {project.warranties.map((w) => (
                  <li key={w.id} className="flex flex-col">
                    <span className="flex justify-between gap-2">
                      <span className="font-medium">
                        {WARRANTY_KIND_LABELS[w.kind]}
                        {w.component ? ` · ${w.component.name}` : ''}
                      </span>
                      <span className="text-muted-foreground">
                        {w.lifetime
                          ? 'Lifetime'
                          : w.expiresOn
                            ? `to ${formatDate(w.expiresOn)}`
                            : ''}
                      </span>
                    </span>
                    {w.note ? (
                      <span className="text-muted-foreground text-xs">{w.note}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

/** Where the invoice is kept, that there is none, or that it still needs filing. */
function InvoiceStatus({ homeId, project }: { homeId: number; project: ProjectDetail }) {
  if (project.invoiceUrl) {
    return (
      <a
        href={project.invoiceUrl}
        target="_blank"
        rel="noreferrer"
        className="text-link inline-flex items-center gap-1.5 self-start text-sm font-semibold hover:underline"
      >
        <ExternalLink aria-hidden className="size-4" />
        Open the invoice
      </a>
    );
  }
  if (project.hasInvoice) {
    return (
      <p className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
        <FileText aria-hidden className="size-4" />
        Invoice attached below
      </p>
    );
  }
  if (project.noInvoice) {
    return (
      <p className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
        <FileX aria-hidden className="size-4" />
        No invoice for this job
      </p>
    );
  }
  return (
    <p className="text-muted-foreground text-sm">
      No invoice on file yet.{' '}
      <Link
        to="/homes/$homeId/projects/$projectId/edit"
        params={{ homeId, projectId: project.id }}
        className="text-link font-medium hover:underline"
      >
        Add its link
      </Link>
    </p>
  );
}

/** What was paid, how, and any balance still owed. */
function PaymentStatus({ project }: { project: ProjectDetail }) {
  const method = project.paymentMethod ? PAYMENT_METHOD_LABELS[project.paymentMethod] : null;
  if (project.amountPaidCents === null && !method) return null;
  const balance =
    project.amountPaidCents !== null && project.costCents !== null
      ? project.costCents - project.amountPaidCents
      : 0;
  return (
    <p className="text-muted-foreground text-sm">
      {project.amountPaidCents !== null ? `Paid ${formatMoney(project.amountPaidCents)}` : 'Paid'}
      {method ? ` by ${method}` : ''}
      {project.paymentCount > 1 ? ` in ${project.paymentCount} payments` : ''}
      {balance > 0 ? (
        <span className="text-worn-foreground font-medium">
          {' '}
          · {formatMoney(balance)} still owed
        </span>
      ) : null}
      {project.paidOffOn ? ` · paid off ${formatDate(project.paidOffOn)}` : ''}
    </p>
  );
}
