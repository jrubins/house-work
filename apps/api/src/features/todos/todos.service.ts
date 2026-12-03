import type { Plan, Todos } from '@app/shared';

/** An ISO date a number of days after another. */
const addDays = (iso: string, days: number) =>
  new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);
import type { CircuitsService } from '../circuits/circuits.service.ts';
import type { ComponentsService } from '../components/components.service.ts';
import type { MaintenanceService } from '../maintenance/maintenance.service.ts';
import type { PaymentsService } from '../payments/payments.service.ts';
import type { DocumentsService } from '../documents/documents.service.ts';
import type { PlansService } from '../plans/plans.service.ts';
import type { LeasesService } from '../rentals/leases.service.ts';
import type { RequestsService } from '../rentals/requests.service.ts';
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
  rentals: {
    leases: LeasesService;
    requests: RequestsService;
    documents: DocumentsService;
    circuits: CircuitsService;
  },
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
      const leasesEnding = (await rentals.leases.list(userId, homeId))
        .filter((l) => l.status === 'current' && within(l.endsOn, 60))
        .toSorted((a, b) => (a.endsOn ?? '').localeCompare(b.endsOn ?? ''));
      const openRequests = (await rentals.requests.list(userId, homeId, true)).toReversed();
      const documents = await rentals.documents.list(userId, homeId);
      // A document replaced by a newer one of its kind (next year's policy) isn't flagged.
      const documentsExpiring = documents.filter(
        (d) =>
          within(d.expiresOn, 30) &&
          !documents.some(
            (other) =>
              other.kind === d.kind &&
              other.expiresOn !== null &&
              d.expiresOn !== null &&
              other.expiresOn > d.expiresOn,
          ),
      );
      // Short months over the past year, before this one, for leases whose rent is recorded.
      const thisMonth = today.slice(0, 7);
      const yearAgo = `${Number(thisMonth.slice(0, 4)) - 1}${thisMonth.slice(4)}`;
      const rentShortfalls = (await rentals.leases.schedules(userId, homeId, thisMonth)).flatMap(
        ({ lease, schedule, hasRent }) =>
          hasRent
            ? schedule
                .filter(
                  (m) => m.month < thisMonth && m.month >= yearAgo && m.receivedCents < m.dueCents,
                )
                .map((m) => ({
                  ...m,
                  leaseId: lease.id,
                  tenantNames: lease.tenants.map((t) => t.name),
                }))
            : [],
      );
      const panels = await rentals.circuits.panels(userId, homeId);
      const bySoonest = (a: Plan, b: Plan) => (a.renewsOn ?? '').localeCompare(b.renewsOn ?? '');
      return {
        componentsWithoutModel: allComponents.filter((c) => !c.model),
        projectsWithoutInvoice: allProjects.filter((p) => !p.hasInvoice && !p.noInvoice),
        projectsWithMismatchedTotals,
        projectsWithBalance,
        maintenanceDue,
        projectsToConfirm: allProjects.filter((p) => p.costEstimated || p.dateApproximate),
        leasesEnding,
        openRequests,
        documentsExpiring,
        rentShortfalls,
        componentsWithoutNameplate: await components.withoutNameplate(userId, homeId),
        componentsNeedingRepair: allComponents.filter((c) => c.condition !== 'working'),
        openChecks: await components.openChecks(userId, homeId),
        panelsWithoutDirectory: panels.filter((p) => p.circuits === 0),
        panelsWithUntestedCircuits: panels.filter((p) => p.untested > 0),
        jobsToClassify: allProjects.filter((p) => p.homeUse === 'rental' && !p.taxTreatment),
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
