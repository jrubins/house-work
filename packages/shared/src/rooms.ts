import { z } from 'zod';
import { CategorySchema, optionalText, requiredText } from './common.ts';

export const RoomSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  floor: z.string().nullable(),
});
export type Room = z.infer<typeof RoomSchema>;

/** A room with what has happened in it, for the Rooms page. */
export const RoomSummarySchema = RoomSchema.extend({
  projectCount: z.number().int(),
  totalCents: z.number().int(),
  lastWorkOn: z.iso.date().nullable(),
  /** Spending per category, largest first. */
  spendByCategory: z.array(z.object({ category: CategorySchema, costCents: z.number().int() })),
  /** Names of the components located in this room. */
  componentNames: z.array(z.string()),
});
export type RoomSummary = z.infer<typeof RoomSummarySchema>;

export const RoomInputSchema = z.object({
  name: requiredText(80, 'Give the room a name'),
  floor: optionalText(80),
});
export type RoomInput = z.infer<typeof RoomInputSchema>;
export type RoomInputForm = z.input<typeof RoomInputSchema>;
