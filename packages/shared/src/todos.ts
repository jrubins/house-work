import { z } from 'zod';
import { ComponentSchema } from './components.ts';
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
});
export type Todos = z.infer<typeof TodosSchema>;

/** How many things the to-do checks found. */
export const countTodos = (todos: Todos) =>
  todos.componentsWithoutModel.length +
  todos.projectsWithoutInvoice.length +
  todos.projectsWithMismatchedTotals.length +
  todos.projectsWithBalance.length;
