import type { Component, MaintenanceTask, Room } from '@app/shared';
import { z } from 'zod';
import { lifespan, type Lifespan } from '@/features/home-components/lifespan';

/** The House page's URL search: the room picked, and whether the add form is open. */
export const HouseSearchSchema = z.object({
  room: z
    .union([z.coerce.number().int().positive(), z.literal('none')])
    .optional()
    .catch(undefined),
  add: z.boolean().optional().catch(undefined),
});
export type HouseSearch = z.infer<typeof HouseSearchSchema>;

export type RoomKey = number | 'none';

/** What's worth flagging on a thing, most pressing first: repairs, then wear, then gaps. */
export interface Flag {
  label: string;
  tone: 'urgent' | 'gap';
}

export interface Thing {
  component: Component;
  lifespan: Lifespan | null;
  /** The soonest upkeep task for it, if any. */
  next: MaintenanceTask | null;
  flag: Flag | null;
}

export interface HouseRoom {
  key: RoomKey;
  name: string;
  things: Thing[];
  /** Something in the room needs repair or is wearing out. */
  needsAttention: boolean;
}

function flagFor(component: Component, life: Lifespan | null): Flag | null {
  if (component.condition === 'not_working') return { label: 'Not working', tone: 'urgent' };
  if (component.condition === 'needs_repair') return { label: 'Needs repair', tone: 'urgent' };
  if (life?.stage === 'worn') return { label: 'Wearing out', tone: 'urgent' };
  if (!component.model) return { label: 'No model no.', tone: 'gap' };
  return null;
}

/** Soonest first; never done (no due date) counts as due now. */
const byDue = (a: MaintenanceTask, b: MaintenanceTask) =>
  (a.dueOn ?? '0000-00-00').localeCompare(b.dueOn ?? '0000-00-00') || a.id - b.id;

/**
 * The home's rooms with the things in each, in the rooms' own order, and "No room" last for
 * things not placed in one (only when there are any).
 */
export function houseRooms(
  rooms: readonly Room[],
  components: readonly Component[],
  maintenance: readonly MaintenanceTask[],
  today: string,
): HouseRoom[] {
  const things = components.map((component): Thing => {
    const life = lifespan(component.installedOn, component.expectedLifeYears, today);
    const next =
      maintenance.filter((task) => task.component?.id === component.id).sort(byDue)[0] ?? null;
    return { component, lifespan: life, next, flag: flagFor(component, life) };
  });
  const room = (key: RoomKey, name: string): HouseRoom => {
    const inRoom = things
      .filter((t) => (key === 'none' ? t.component.room === null : t.component.room?.id === key))
      .sort((a, b) => a.component.name.localeCompare(b.component.name));
    return {
      key,
      name,
      things: inRoom,
      needsAttention: inRoom.some((t) => t.flag?.tone === 'urgent'),
    };
  };
  const result = rooms.map((r) => room(r.id, r.name));
  const unplaced = room('none', 'No room');
  return unplaced.things.length > 0 ? [...result, unplaced] : result;
}

/** The room to show: the one asked for if it exists, else the first with things in it. */
export function pickRoom(rooms: readonly HouseRoom[], asked: RoomKey | undefined) {
  return (
    rooms.find((r) => r.key === asked) ?? rooms.find((r) => r.things.length > 0) ?? rooms[0] ?? null
  );
}
