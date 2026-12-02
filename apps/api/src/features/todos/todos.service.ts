import type { Plan, Todos } from '@app/shared';

/** An ISO date a number of days after another. */
const addDays = (iso: string, days: number) =>
  new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);
import type { ComponentsService } from '../components/components.service.ts';
import type { MaintenanceService } from '../maintenance/maintenance.service.ts';
import type { PaymentsService } from '../payments/payments.service.ts';
import type { PlansService } from '../plans/plans.service.ts';
import type { ProjectsService } from '../projects/projects.service.ts';

/**
 * The to-do checks: components without a model number, projects with neither an invoice link
 * nor a note that there's no invoice, projects whose line items don't add up to the total,
 * balances owed, maintenance due, totals and dates to confirm, and unmatched payments.
 * Newest work first; components by name.
 */
export function createTodosService(
  components: ComponentsService,
  projects: ProjectsService,
  maintenance: MaintenanceService,
  payments: PaymentsService,
  plans: PlansService,
) {
  return {
    async list(userId: string, homeId: number): Promise<Todos> {
      // Both lists check that the user belongs to the home.
      const [allComponents, allProjects, projectsWithMismatchedTotals, projectsWithBalance] =
        await Promise.all([
          components.list(userId, homeId),
          projects.list(userId, homeId),
          projects.mismatchedTotals(userId, homeId),
          projects.balances(userId, homeId),
        ]);
      const maintenanceDue = await maintenance.due(userId, homeId);
      const unmatchedPayments = await payments.list(userId, homeId, { unmatched: true });
      const today = new Date().toISOString().slice(0, 10);
      const within = (date: string | null, days: number) =>
        date !== null && date <= addDays(today, days);
      const active = (await plans.list(userId, homeId)).filter((p) => p.status === 'active');
      const bySoonest = (a: Plan, b: Plan) => (a.renewsOn ?? '').localeCompare(b.renewsOn ?? '');
      return {
        componentsWithoutModel: allComponents.filter((c) => !c.model),
        projectsWithoutInvoice: allProjects.filter((p) => !p.invoiceUrl && !p.noInvoice),
        projectsWithMismatchedTotals,
        projectsWithBalance,
        maintenanceDue,
        projectsToConfirm: allProjects.filter((p) => p.costEstimated || p.dateApproximate),
        unmatchedPayments,
        plansRenewing: active.filter((p) => within(p.renewsOn, 30)).toSorted(bySoonest),
        plansWithUnusedVisits: active
          .filter(
            (p) =>
              p.includedVisits !== null &&
              p.visitsUsed < p.includedVisits &&
              within(p.renewsOn, 90),
          )
          .toSorted(bySoonest)
          .map((plan) => ({ plan, visitsLeft: (plan.includedVisits ?? 0) - plan.visitsUsed })),
      };
    },
  };
}

export type TodosService = ReturnType<typeof createTodosService>;
