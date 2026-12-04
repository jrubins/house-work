import type { Db } from '@app/db';
import {
  CategorySchema,
  TandemSchema,
  byPosition,
  circuitPosition,
  sortPhotos,
  type Category,
  type Room,
  type RoomInput,
  type RoomSummary,
  type RoomsInput,
} from '@app/shared';
import { conflict, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';
import { roomPhotos } from '../photos/photo-rows.ts';

const toRoom = (row: { id: number; name: string; floor: string | null }): Room => ({
  id: row.id,
  name: row.name,
  floor: row.floor,
});

/** Rooms: where in the house work happened and components live. */
export function createRoomsService(db: Db, requireAccess: RequireAccess) {
  async function checkNameFree(homeId: number, name: string, exceptId?: number): Promise<void> {
    const same = await db.orm.public.Room.where({ homeId })
      .where((r) => r.name.ilike(name.replace(/[\\%_]/g, '\\$&')))
      .select('id')
      .all();
    if (same.some((room) => room.id !== exceptId)) {
      throw conflict(`There's already a room called “${name}”`);
    }
  }

  return {
    /** Every room with its spending, components and latest work, sorted by name. */
    async list(userId: string, homeId: number): Promise<RoomSummary[]> {
      await requireAccess(userId, homeId, 'view');
      const [rooms, projects, components, circuitLinks, notes, photos] = await Promise.all([
        db.orm.public.Room.where({ homeId })
          .orderBy([(r) => r.name.asc(), (r) => r.id.asc()])
          .limit(500)
          .all(),
        db.orm.public.Project.where({ homeId })
          .where((p) => p.roomId.isNotNull())
          .select('roomId', 'category', 'costCents', 'completedOn')
          .all(),
        db.orm.public.Component.where({ homeId })
          .where((c) => c.roomId.isNotNull())
          .select('roomId', 'name')
          .orderBy([(c) => c.name.asc(), (c) => c.id.asc()])
          .all(),
        db.orm.public.Circuit.where({ homeId })
          .include('panel', (panel) => panel.select('id', 'name'))
          .include('rooms', (links) => links.select('roomId'))
          .limit(5000)
          .all(),
        db.orm.public.ComponentRoomNote.where({ homeId })
          .include('component', (component) => component.select('id', 'name'))
          .all(),
        roomPhotos(db, homeId),
      ]);
      const circuits = circuitLinks
        .flatMap((circuit) => {
          if (!circuit.panel) return [];
          const placement = {
            slot: circuit.slot,
            poles: circuit.poles,
            tandem: circuit.tandem ? TandemSchema.parse(circuit.tandem) : null,
          };
          return [
            {
              roomIds: circuit.rooms.map((link) => link.roomId),
              ref: {
                id: circuit.id,
                panel: { id: circuit.panel.id, name: circuit.panel.name },
                position: circuitPosition(placement),
                label: circuit.label,
                amps: circuit.amps,
                volts: circuit.poles > 1 ? 240 : 120,
              },
              placement,
            },
          ];
        })
        .toSorted(
          (a, b) =>
            a.ref.panel.name.localeCompare(b.ref.panel.name) ||
            byPosition(a.placement, b.placement),
        );
      return rooms.map((room) => {
        const work = projects.filter((p) => p.roomId === room.id);
        const byCategory = new Map<Category, number>();
        for (const p of work) {
          const category = CategorySchema.parse(p.category);
          byCategory.set(category, (byCategory.get(category) ?? 0) + (p.costCents ?? 0));
        }
        return {
          ...toRoom(room),
          projectCount: work.length,
          totalCents: work.reduce((sum, p) => sum + (p.costCents ?? 0), 0),
          lastWorkOn:
            work
              .map((p) => p.completedOn)
              .toSorted()
              .at(-1) ?? null,
          spendByCategory: [...byCategory]
            .map(([category, costCents]) => ({ category, costCents }))
            .toSorted((a, b) => b.costCents - a.costCents),
          componentNames: components.filter((c) => c.roomId === room.id).map((c) => c.name),
          circuits: circuits.filter((c) => c.roomIds.includes(room.id)).map((c) => c.ref),
          componentNotes: notes
            .flatMap((n) =>
              n.roomId === room.id && n.component
                ? [{ component: { id: n.component.id, name: n.component.name }, note: n.note }]
                : [],
            )
            .toSorted((a, b) => a.component.name.localeCompare(b.component.name)),
          photos: sortPhotos(photos.filter((p) => p.roomId === room.id).map((p) => p.photo)),
        };
      });
    },

    async create(userId: string, homeId: number, input: RoomInput): Promise<Room> {
      await requireAccess(userId, homeId, 'edit');
      await checkNameFree(homeId, input.name);
      return toRoom(await db.orm.public.Room.create({ homeId, ...input }));
    },

    /** Adds several rooms at once; refuses them all if any name is taken or repeated. */
    async createMany(userId: string, homeId: number, input: RoomsInput): Promise<Room[]> {
      await requireAccess(userId, homeId, 'edit');
      const names = input.rooms.map((room) => room.name.toLowerCase());
      const repeated = names.find((name, index) => names.indexOf(name) !== index);
      if (repeated) throw conflict(`“${repeated}” is listed twice`);
      for (const room of input.rooms) await checkNameFree(homeId, room.name);
      return db.transaction(async (tx) => {
        const created: Room[] = [];
        for (const room of input.rooms) {
          created.push(toRoom(await tx.orm.public.Room.create({ homeId, ...room })));
        }
        return created;
      });
    },

    async update(userId: string, homeId: number, id: number, input: RoomInput): Promise<Room> {
      await requireAccess(userId, homeId, 'edit');
      await checkNameFree(homeId, input.name, id);
      const row = await db.orm.public.Room.where({ homeId, id }).update(input);
      if (!row) throw notFound(`Room ${id} not found`);
      return toRoom(row);
    },

    /** Deletes the room; its projects and components stay, without a room. */
    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.Room.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Room ${id} not found`);
    },
  };
}

export type RoomsService = ReturnType<typeof createRoomsService>;
