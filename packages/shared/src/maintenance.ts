import { z } from 'zod';
import { optionalDate, optionalId, optionalInt, optionalText, requiredText } from './common.ts';

export const MaintenanceTaskSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  intervalMonths: z.number().int(),
  lastDoneOn: z.iso.date().nullable(),
  /** One interval after it was last done; null when it has never been done (due now). */
  dueOn: z.iso.date().nullable(),
  notes: z.string().nullable(),
  component: z.object({ id: z.number().int(), name: z.string() }).nullable(),
});
export type MaintenanceTask = z.infer<typeof MaintenanceTaskSchema>;

export const MaintenanceInputSchema = z.object({
  title: requiredText(200, 'Say what needs doing'),
  intervalMonths: optionalInt(1, 120).refine((value) => value !== null, 'How often, in months'),
  lastDoneOn: optionalDate,
  notes: optionalText(1000),
  componentId: optionalId,
});
export type MaintenanceInput = z.infer<typeof MaintenanceInputSchema>;
export type MaintenanceInputForm = z.input<typeof MaintenanceInputSchema>;

/** POST /maintenance/:id/done: when it was done (today if not given). */
export const MaintenanceDoneSchema = z.object({ doneOn: optionalDate });
export type MaintenanceDone = z.infer<typeof MaintenanceDoneSchema>;

/** Adds months to an ISO date, keeping the day where it can (Jan 31 + 1 month = Feb 28). */
export function addMonths(iso: string, months: number): string {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}
