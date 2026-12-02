import type { Todos } from '@app/shared';
import type { ComponentsService } from '../components/components.service.ts';
import type { MaintenanceService } from '../maintenance/maintenance.service.ts';
import type { ProjectsService } from '../projects/projects.service.ts';

/**
 * The to-do checks: components without a model number, projects with neither an invoice link
 * nor a note that there's no invoice, and projects whose line items don't add up to the total.
 * Newest work first; components by name.
 */
export function createTodosService(
  components: ComponentsService,
  projects: ProjectsService,
  maintenance: MaintenanceService,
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
      return {
        componentsWithoutModel: allComponents.filter((c) => !c.model),
        projectsWithoutInvoice: allProjects.filter((p) => !p.invoiceUrl && !p.noInvoice),
        projectsWithMismatchedTotals,
        projectsWithBalance,
        maintenanceDue,
        projectsToConfirm: allProjects.filter((p) => p.costEstimated || p.dateApproximate),
      };
    },
  };
}

export type TodosService = ReturnType<typeof createTodosService>;
