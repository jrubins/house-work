import { z } from 'zod';
import { CategorySchema } from './common.ts';
import { ProjectSummarySchema } from './projects.ts';

/** GET /homes/:homeId/summary: the Overview page. */
export const HomeSummarySchema = z.object({
  totalCents: z.number().int(),
  projectCount: z.number().int(),
  componentCount: z.number().int(),
  vendorCount: z.number().int(),
  roomCount: z.number().int(),
  /** One entry per year that has work, oldest first. */
  spendByYear: z.array(
    z.object({
      year: z.number().int(),
      costCents: z.number().int(),
      projectCount: z.number().int(),
      categories: z.array(CategorySchema),
    }),
  ),
  recentProjects: z.array(ProjectSummarySchema),
  /** Components with an install date and expected life, most worn first. */
  lifespans: z.array(
    z.object({
      componentId: z.number().int(),
      name: z.string(),
      installedOn: z.iso.date(),
      expectedLifeYears: z.number().int(),
      ageYears: z.number(),
      percentUsed: z.number().int(),
    }),
  ),
  /** Warranties (of components and of jobs) that end within the next year, soonest first. */
  warrantiesEndingSoon: z.array(
    z.object({
      /** What it covers: the component, or the job with the kind of warranty. */
      name: z.string(),
      expiresOn: z.iso.date(),
      componentId: z.number().int().nullable(),
      projectId: z.number().int().nullable(),
    }),
  ),
});
export type HomeSummary = z.infer<typeof HomeSummarySchema>;
