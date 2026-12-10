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

/** The checks that ask for something now: money owed, upkeep due, tenants, renewals, repairs. */
export const NEEDS_YOU_CHECKS = [
  'projectsWithBalance',
  'maintenanceDue',
  'openRequests',
  'rentShortfalls',
  'leasesEnding',
  'documentsExpiring',
  'plansRenewing',
  'plansWithUnusedVisits',
  'componentsNeedingRepair',
] as const satisfies readonly (keyof Todos)[];

/** The checks that find gaps in the records: nothing here is urgent. */
export const FILL_IN_LATER_CHECKS = [
  'projectsWithoutInvoice',
  'projectsWithMismatchedTotals',
  'projectsToConfirm',
  'unmatchedPayments',
  'jobsToClassify',
  'openChecks',
  'panelsWithoutDirectory',
  'panelsWithUntestedCircuits',
  'componentsWithoutNameplate',
  'componentsWithoutModel',
] as const satisfies readonly (keyof Todos)[];

export type TodoGroup = 'needsYou' | 'fillInLater';

const GROUP_CHECKS = { needsYou: NEEDS_YOU_CHECKS, fillInLater: FILL_IN_LATER_CHECKS };

/** How many things one group of to-do checks found. */
export const countTodoGroup = (todos: Todos, group: TodoGroup) =>
  GROUP_CHECKS[group].reduce((total, key) => total + todos[key].length, 0);

/** The to-dos with every check outside the group emptied, so a list shows only its group. */
export const pickTodoGroup = (todos: Todos, group: TodoGroup): Todos => {
  const other = group === 'needsYou' ? FILL_IN_LATER_CHECKS : NEEDS_YOU_CHECKS;
  return { ...todos, ...Object.fromEntries(other.map((key) => [key, []])) };
};

/** How many things the to-do checks found. */
export const countTodos = (todos: Todos) =>
  countTodoGroup(todos, 'needsYou') + countTodoGroup(todos, 'fillInLater');
