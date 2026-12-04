import { z } from 'zod';
import { PanelStatusSchema } from './circuits.ts';
import { ComponentCheckSchema, ComponentSchema } from './components.ts';
import { MaintenanceTaskSchema } from './maintenance.ts';
import { PaymentSchema } from './payments.ts';
import { PlanSchema } from './plans.ts';
import { HomeDocumentSchema } from './documents.ts';
import { LeaseSchema, RentMonthSchema, TenantRequestSchema } from './rentals.ts';
import { ProjectSummarySchema } from './projects.ts';

/**
 * GET /homes/:homeId/todos: checks for records that aren't complete or don't look right.
 * Each list is one check; new checks add a list.
 */
export const TodosSchema = z.object({
  /** Components with no model number (needed to look up manuals, parts and recalls). */
  componentsWithoutModel: z.array(ComponentSchema),
  /** Projects with no invoice link and no note that there is no invoice. */
  projectsWithoutInvoice: z.array(ProjectSummarySchema),
  /** Projects whose line items don't add up to the total. */
  projectsWithMismatchedTotals: z.array(
    z.object({ project: ProjectSummarySchema, lineItemsTotalCents: z.number().int() }),
  ),
  /** Projects paid in part: amount paid is less than the total. */
  projectsWithBalance: z.array(
    z.object({ project: ProjectSummarySchema, balanceCents: z.number().int() }),
  ),
  /** Maintenance overdue or due within 30 days, soonest first (never done first of all). */
  maintenanceDue: z.array(MaintenanceTaskSchema),
  /** Projects whose total is an estimate or whose date is approximate. */
  projectsToConfirm: z.array(ProjectSummarySchema),
  /** Payments not matched to a job yet, oldest first. */
  unmatchedPayments: z.array(PaymentSchema),
  /** Active plans that renew or end within 30 days, soonest first. */
  plansRenewing: z.array(PlanSchema),
  /** Active plans with included visits left in a term that ends within 90 days. */
  plansWithUnusedVisits: z.array(z.object({ plan: PlanSchema, visitsLeft: z.number().int() })),
  /** Current leases ending within 60 days (or already past their end), soonest first. */
  leasesEnding: z.array(LeaseSchema),
  /** Tenant requests not yet done or declined, oldest first. */
  openRequests: z.array(TenantRequestSchema),
  /** Documents expiring within 30 days or expired, unless a newer one of the kind replaced it. */
  documentsExpiring: z.array(HomeDocumentSchema),
  /** Major equipment (furnace, water heater, appliances…) with no nameplate photo yet. */
  componentsWithoutNameplate: z.array(ComponentSchema),
  /** Months in the past year whose rent came in short (for leases whose rent is recorded). */
  rentShortfalls: z.array(
    RentMonthSchema.extend({ leaseId: z.number().int(), tenantNames: z.array(z.string()) }),
  ),
  /** Jobs done while the home was rented, not yet marked repair or improvement. */
  jobsToClassify: z.array(ProjectSummarySchema),
  /** Components that need repair or don't work, by name. */
  componentsNeedingRepair: z.array(ComponentSchema),
  /** Things still to check on components, oldest first. */
  openChecks: z.array(
    z.object({
      check: ComponentCheckSchema,
      component: z.object({ id: z.number().int(), name: z.string() }),
    }),
  ),
  /** Electrical panels with no breakers listed yet. */
  panelsWithoutDirectory: z.array(PanelStatusSchema),
  /** Panels with breakers copied from a label that no one has tested yet. */
  panelsWithUntestedCircuits: z.array(PanelStatusSchema),
});
export type Todos = z.infer<typeof TodosSchema>;

/** How many things the to-do checks found. */
export const countTodos = (todos: Todos) =>
  todos.componentsWithoutModel.length +
  todos.projectsWithoutInvoice.length +
  todos.projectsWithMismatchedTotals.length +
  todos.projectsWithBalance.length +
  todos.maintenanceDue.length +
  todos.projectsToConfirm.length +
  todos.unmatchedPayments.length +
  todos.plansRenewing.length +
  todos.plansWithUnusedVisits.length +
  todos.leasesEnding.length +
  todos.openRequests.length +
  todos.documentsExpiring.length +
  todos.jobsToClassify.length +
  todos.rentShortfalls.length +
  todos.componentsWithoutNameplate.length +
  todos.componentsNeedingRepair.length +
  todos.openChecks.length +
  todos.panelsWithoutDirectory.length +
  todos.panelsWithUntestedCircuits.length;
