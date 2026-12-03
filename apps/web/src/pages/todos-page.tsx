import { countTodos } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { CircleCheck } from 'lucide-react';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { MaintenanceList } from '@/features/maintenance/maintenance-list';
import { MatchPayment } from '@/features/payments/match-payment';
import { PaymentList } from '@/features/payments/payment-list';
import { useUpdatePayment } from '@/features/payments/queries';
import { projectsQueryOptions } from '@/features/projects/queries';
import { useSetTaxTreatment } from '@/features/rentals/queries';
import { monthLabel } from '@/features/rentals/months';
import { RequestList } from '@/features/rentals/request-list';
import { DocumentList } from '@/features/documents/document-list';
import { useMarkMaintenanceDone } from '@/features/maintenance/queries';
import { ComponentModelRow } from '@/features/todos/component-model-row';
import { ProjectInvoiceRow } from '@/features/todos/project-invoice-row';
import {
  todosQueryOptions,
  useSetComponentModel,
  useSetProjectInvoice,
} from '@/features/todos/queries';
import { ConditionBadge } from '@/features/home-components/condition-badge';
import { formatDate, formatMoney, formatWorkDate, plural, todayIso } from '@/lib/format';

export function TodosPage() {
  const home = useCurrentHome();
  const { data: todos } = useSuspenseQuery(todosQueryOptions(home.id));
  const setModel = useSetComponentModel(home.id);
  const setInvoice = useSetProjectInvoice(home.id);
  const markDone = useMarkMaintenanceDone(home.id);
  const { data: allProjects } = useSuspenseQuery(projectsQueryOptions(home.id));
  const updatePayment = useUpdatePayment(home.id);
  const setTaxTreatment = useSetTaxTreatment(home.id);
  const editable = canEdit(home.role);
  const {
    componentsWithoutModel: components,
    projectsWithoutInvoice: projects,
    projectsWithMismatchedTotals: mismatched,
    projectsWithBalance: balances,
    maintenanceDue,
    projectsToConfirm,
    unmatchedPayments,
    plansRenewing,
    plansWithUnusedVisits,
    leasesEnding,
    openRequests,
    documentsExpiring,
    jobsToClassify,
    rentShortfalls,
    componentsWithoutNameplate,
    panelsWithoutDirectory,
    panelsWithUntestedCircuits,
    componentsNeedingRepair,
    openChecks,
  } = todos;

  return (
    <>
      <PageHeader
        title="To do"
        description="Upkeep that's due, and gaps to fill so every component can be looked up and every job has its invoice."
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

      {maintenanceDue.length > 0 ? (
        <Panel title={`Maintenance due (${maintenanceDue.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Overdue, never done, or due in the next 30 days. Mark each one done when it’s done.
          </p>
          <MaintenanceList
            homeId={home.id}
            tasks={maintenanceDue}
            today={todayIso()}
            showComponent
            onDone={
              editable
                ? (task) => markDone.mutate({ id: task.id, input: { doneOn: null } })
                : undefined
            }
          />
        </Panel>
      ) : null}

      {openRequests.length > 0 ? (
        <Panel title={`Tenant requests to handle (${openRequests.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Requests not yet done or declined, oldest first.{' '}
            <Link
              to="/homes/$homeId/rental"
              params={{ homeId: home.id }}
              className="text-link underline underline-offset-2"
            >
              Update them on the Rental page
            </Link>
            .
          </p>
          <RequestList homeId={home.id} requests={openRequests} />
        </Panel>
      ) : null}

      {rentShortfalls.length > 0 ? (
        <Panel title={`Rent short (${rentShortfalls.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Months in the past year where less came in than the lease’s rent and charges. Record the
            missing rent, or check with the tenants.
          </p>
          <ul className="divide-y">
            {rentShortfalls.map((m) => (
              <li
                key={`${m.leaseId}-${m.month}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"
              >
                <Link
                  to="/homes/$homeId/rental"
                  params={{ homeId: home.id }}
                  className="flex-1 font-semibold hover:underline"
                >
                  {monthLabel(m.month)} · {m.tenantNames.join(', ')}
                </Link>
                <span className="text-sm tabular-nums">
                  {formatMoney(m.receivedCents)} of {formatMoney(m.dueCents)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {leasesEnding.length > 0 ? (
        <Panel title={`Leases ending soon (${leasesEnding.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Renew, or plan for the move-out and finding new tenants.
          </p>
          <ul className="divide-y">
            {leasesEnding.map((lease) => (
              <li key={lease.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <Link
                  to="/homes/$homeId/rental"
                  params={{ homeId: home.id }}
                  className="flex-1 font-semibold hover:underline"
                >
                  {lease.tenants.map((t) => t.name).join(', ')}
                </Link>
                <span className="text-sm">Ends {lease.endsOn ? formatDate(lease.endsOn) : ''}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {documentsExpiring.length > 0 ? (
        <Panel title={`Documents expiring (${documentsExpiring.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Renew each one and add the new document on the Documents page.
          </p>
          <DocumentList documents={documentsExpiring} today={todayIso()} />
        </Panel>
      ) : null}

      {jobsToClassify.length > 0 ? (
        <Panel title={`Rental jobs to classify (${jobsToClassify.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Work done while the home was rented: a repair is expensed that year; an improvement is
            capitalized. Check with your tax preparer when unsure.
          </p>
          <ul className="divide-y">
            {jobsToClassify.map((project) => (
              <li key={project.id} className="flex flex-wrap items-center gap-2 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link
                    to="/homes/$homeId/projects/$projectId"
                    params={{ homeId: home.id, projectId: project.id }}
                    className="truncate font-semibold hover:underline"
                  >
                    {project.title}
                  </Link>
                  <span className="text-muted-foreground text-xs">
                    {formatDate(project.completedOn)} · {formatMoney(project.costCents)}
                  </span>
                </span>
                {editable ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`${project.title} was a repair`}
                      onClick={() =>
                        setTaxTreatment.mutate({
                          projectId: project.id,
                          input: { taxTreatment: 'repair' },
                        })
                      }
                    >
                      Repair
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`${project.title} was an improvement`}
                      onClick={() =>
                        setTaxTreatment.mutate({
                          projectId: project.id,
                          input: { taxTreatment: 'improvement' },
                        })
                      }
                    >
                      Improvement
                    </Button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {plansWithUnusedVisits.length > 0 ? (
        <Panel title={`Included visits to book (${plansWithUnusedVisits.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Visits your plans include that haven’t been used this term. Book them before the plan
            renews, or they’re lost.
          </p>
          <ul className="divide-y">
            {plansWithUnusedVisits.map(({ plan, visitsLeft }) => (
              <li key={plan.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link
                    to="/homes/$homeId/plans"
                    params={{ homeId: home.id }}
                    className="font-semibold hover:underline"
                  >
                    {plan.name}
                  </Link>
                  <span className="text-muted-foreground text-xs">{plan.vendor?.name ?? ''}</span>
                </span>
                <span className="text-sm">
                  {visitsLeft} of {plural(plan.includedVisits ?? 0, plan.visitLabel ?? 'visit')}{' '}
                  left
                  {plan.renewsOn ? `, renews ${formatDate(plan.renewsOn)}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {plansRenewing.length > 0 ? (
        <Panel title={`Plans renewing soon (${plansRenewing.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Decide whether to keep each plan before it renews (or ends, if it doesn’t renew on its
            own).
          </p>
          <ul className="divide-y">
            {plansRenewing.map((plan) => (
              <li key={plan.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link
                    to="/homes/$homeId/plans"
                    params={{ homeId: home.id }}
                    className="font-semibold hover:underline"
                  >
                    {plan.name}
                  </Link>
                  <span className="text-muted-foreground text-xs">
                    {plan.vendor?.name ?? ''}
                    {plan.priceCents !== null ? ` · ${formatMoney(plan.priceCents)}` : ''}
                  </span>
                </span>
                <span className="text-sm">
                  {plan.autoRenew ? 'Renews' : 'Ends'}{' '}
                  {plan.renewsOn ? formatDate(plan.renewsOn) : ''}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {unmatchedPayments.length > 0 ? (
        <Panel title={`Payments to match (${unmatchedPayments.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Payments not yet tied to a job, such as lines from a bank export. Match each to the job
            it paid for so the job’s balance is right.
          </p>
          <PaymentList
            payments={unmatchedPayments}
            showVendor
            actions={
              editable
                ? (payment) => (
                    <MatchPayment
                      payment={payment}
                      projects={allProjects}
                      onMatch={(p, projectId) =>
                        updatePayment.mutateAsync({
                          id: p.id,
                          input: {
                            paidOn: p.paidOn,
                            amountCents: p.amountCents,
                            method: p.method,
                            methodDetail: p.methodDetail,
                            account: p.account,
                            reference: p.reference,
                            note: p.note,
                            vendorId: p.vendor?.id ?? null,
                            servicePlanId: null,
                            leaseId: null,
                            expenseCategory: null,
                            projectId,
                          },
                        })
                      }
                    />
                  )
                : undefined
            }
          />
        </Panel>
      ) : null}

      {componentsNeedingRepair.length > 0 ? (
        <Panel title={`Needs repair (${componentsNeedingRepair.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Things that are broken or not working right. Log the repair as work on the component,
            then mark it working again.
          </p>
          <ul className="divide-y">
            {componentsNeedingRepair.map((component) => (
              <li key={component.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <Link
                  to="/homes/$homeId/components/$componentId"
                  params={{ homeId: home.id, componentId: component.id }}
                  className="flex-1 font-semibold hover:underline"
                >
                  {component.name}
                </Link>
                <ConditionBadge condition={component.condition} />
                <span className="text-muted-foreground text-sm">{component.room?.name ?? ''}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {openChecks.length > 0 ? (
        <Panel title={`Things to check (${openChecks.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Open questions from walkthroughs. Record what you find on each component.
          </p>
          <ul className="divide-y">
            {openChecks.map(({ check, component }) => (
              <li key={check.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
                <span className="flex-1 text-sm">{check.text}</span>
                <Link
                  to="/homes/$homeId/components/$componentId"
                  params={{ homeId: home.id, componentId: component.id }}
                  className="text-sm font-semibold hover:underline"
                >
                  {component.name}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {panelsWithoutDirectory.length + panelsWithUntestedCircuits.length > 0 ? (
        <Panel
          title={`Breaker directories (${panelsWithoutDirectory.length + panelsWithUntestedCircuits.length})`}
        >
          <p className="text-muted-foreground -mt-2 text-sm">
            List each panel’s breakers from the label on its door (or share a photo of it with
            Claude), then switch breakers off one at a time to confirm what they power.
          </p>
          <ul className="divide-y">
            {[...panelsWithoutDirectory, ...panelsWithUntestedCircuits].map((status) => (
              <li
                key={status.panel.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"
              >
                <Link
                  to="/homes/$homeId/components/$componentId"
                  params={{ homeId: home.id, componentId: status.panel.id }}
                  className="flex-1 font-semibold hover:underline"
                >
                  {status.panel.name}
                </Link>
                <span className="text-muted-foreground text-sm">
                  {status.circuits === 0
                    ? 'No breakers listed'
                    : `${status.untested} of ${plural(status.circuits, 'breaker')} not tested`}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {componentsWithoutNameplate.length > 0 ? (
        <Panel title={`Nameplate photos to take (${componentsWithoutNameplate.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Major equipment without a photo of its nameplate (the rating label with model and serial
            number). Share the photo with Claude to attach it and fill in the details.
          </p>
          <ul className="divide-y">
            {componentsWithoutNameplate.map((component) => (
              <li key={component.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <Link
                  to="/homes/$homeId/components/$componentId"
                  params={{ homeId: home.id, componentId: component.id }}
                  className="flex-1 font-semibold hover:underline"
                >
                  {component.name}
                </Link>
                <span className="text-muted-foreground text-sm">{component.room?.name ?? ''}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {balances.length > 0 ? (
        <Panel title={`Balances owed (${balances.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Jobs paid in part. When the rest is paid, add the payment on the job.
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
                      to="/homes/$homeId/projects/$projectId"
                      params={{ homeId: home.id, projectId: project.id }}
                      aria-label={`Add a payment for ${project.title}`}
                    >
                      Add payment
                    </Link>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {projectsToConfirm.length > 0 ? (
        <Panel title={`To confirm (${projectsToConfirm.length})`}>
          <p className="text-muted-foreground -mt-2 text-sm">
            Jobs logged with an estimated total or an approximate date. Check the invoice or your
            records, then edit the job and untick the estimate.
          </p>
          <ul className="divide-y">
            {projectsToConfirm.map((project) => (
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
                    {[
                      project.dateApproximate
                        ? `date ${formatWorkDate(project).toLowerCase()}`
                        : null,
                      project.costEstimated
                        ? `total ${formatMoney(project.costCents)} estimated`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                {editable ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link
                      to="/homes/$homeId/projects/$projectId/edit"
                      params={{ homeId: home.id, projectId: project.id }}
                      aria-label={`Confirm ${project.title}`}
                    >
                      Review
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
