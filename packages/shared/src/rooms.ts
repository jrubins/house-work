import { z } from 'zod';
import { CircuitRefSchema } from './circuits.ts';
import { ComponentPhotoSchema } from './photos.ts';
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
  /** The breakers that power it. */
  circuits: z.array(CircuitRefSchema),
  /** Whole-house components' notes for this room ("Windows: 2 double-hung"). */
  componentNotes: z.array(
    z.object({ component: z.object({ id: z.number().int(), name: z.string() }), note: z.string() }),
  ),
  /** Photos showing the room. */
  photos: z.array(ComponentPhotoSchema),
});
export type RoomSummary = z.infer<typeof RoomSummarySchema>;

export const RoomInputSchema = z.object({
  name: requiredText(80, 'Give the room a name'),
  floor: optionalText(80),
});
export type RoomInput = z.infer<typeof RoomInputSchema>;
export type RoomInputForm = z.input<typeof RoomInputSchema>;

/** Adding several rooms at once (setting up a home). */
export const RoomsInputSchema = z.object({
  rooms: z.array(RoomInputSchema).min(1).max(50),
});
export type RoomsInput = z.infer<typeof RoomsInputSchema>;
