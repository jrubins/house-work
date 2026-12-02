import type { Db } from '@app/db';
import type { Category, HomeSummary } from '@app/shared';
import type { ProjectsService } from '../projects/projects.service.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const YEAR_DAYS = 365.25;

/** Days from one ISO date to another. */
const daysBetween = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;

/** The Overview page: totals, spending per year, recent work and what's wearing out. */
export function createSummaryService(db: Db, projects: ProjectsService) {
  return {
    /** `today` is an ISO date; tests pass a fixed one. */
    async get(
      userId: string,
      homeId: number,
      today = new Date().toISOString().slice(0, 10),
    ): Promise<HomeSummary> {
      // Listing projects checks that the user belongs to the home.
      const work = await projects.list(userId, homeId);
      const [components, vendors, rooms] = await Promise.all([
        db.orm.public.Component.where({ homeId })
          .select('id', 'name', 'installedOn', 'expectedLifeYears', 'warrantyExpiresOn')
          .all(),
        db.orm.public.Vendor.where({ homeId }).aggregate((a) => ({ count: a.count() })),
        db.orm.public.Room.where({ homeId }).aggregate((a) => ({ count: a.count() })),
      ]);

      const years = new Map<
        number,
        { costCents: number; projectCount: number; categories: Set<Category> }
      >();
      for (const project of work) {
        const year = Number(project.completedOn.slice(0, 4));
        const entry = years.get(year) ?? { costCents: 0, projectCount: 0, categories: new Set() };
        entry.costCents += project.costCents ?? 0;
        entry.projectCount += 1;
        entry.categories.add(project.category);
        years.set(year, entry);
      }

      const lifespans = components
        .flatMap((c) => {
          if (!c.installedOn || !c.expectedLifeYears) return [];
          const ageYears = Math.max(0, daysBetween(c.installedOn, today) / YEAR_DAYS);
          return [
            {
              componentId: c.id,
              name: c.name,
              installedOn: c.installedOn,
              expectedLifeYears: c.expectedLifeYears,
              ageYears: Math.round(ageYears * 10) / 10,
              percentUsed: Math.round((ageYears / c.expectedLifeYears) * 100),
            },
          ];
        })
        .toSorted((a, b) => b.percentUsed - a.percentUsed || a.componentId - b.componentId);

      const warrantiesEndingSoon = components
        .flatMap((c) => {
          if (!c.warrantyExpiresOn) return [];
          const daysLeft = daysBetween(today, c.warrantyExpiresOn);
          if (daysLeft < 0 || daysLeft > 365) return [];
          return [{ componentId: c.id, name: c.name, warrantyExpiresOn: c.warrantyExpiresOn }];
        })
        .toSorted((a, b) => a.warrantyExpiresOn.localeCompare(b.warrantyExpiresOn));

      return {
        totalCents: work.reduce((sum, p) => sum + (p.costCents ?? 0), 0),
        projectCount: work.length,
        componentCount: components.length,
        vendorCount: vendors.count,
        roomCount: rooms.count,
        spendByYear: [...years]
          .toSorted(([a], [b]) => a - b)
          .map(([year, entry]) => ({
            year,
            costCents: entry.costCents,
            projectCount: entry.projectCount,
            categories: [...entry.categories],
          })),
        recentProjects: work.slice(0, 5),
        lifespans: lifespans.slice(0, 8),
        warrantiesEndingSoon,
      };
    },
  };
}

export type SummaryService = ReturnType<typeof createSummaryService>;
