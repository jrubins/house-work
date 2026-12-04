import type { Db } from '@app/db';
import {
  CATALOG,
  catalogItem,
  catalogKeysFor,
  type Checklist,
  type ChecklistAnswerInput,
  type ChecklistItem,
} from '@app/shared';
import { invalidReference } from '../../lib/http-error.ts';
import { matchName } from '../../lib/names.ts';
import type { RequireAccess } from '../homes/access.ts';

/** One answer from the checklist tool: have it (in these rooms) or not. */
export interface ChecklistAnswer {
  key: string;
  has: boolean;
  /** Rooms it's in, by name (matched, or created): one component per room. */
  rooms: string[];
}

/**
 * The home checklist: common components, and for each whether the home has it (its
 * components, matched by catalog key or by name), doesn't, or hasn't said.
 */
export function createChecklistService(db: Db, requireAccess: RequireAccess) {
  const service = {
    async get(userId: string, homeId: number): Promise<Checklist> {
      await requireAccess(userId, homeId, 'view');
      const components = await db.orm.public.Component.where({ homeId })
        .select('id', 'name', 'catalogKey')
        .include('room', (room) => room.select('id', 'name'))
        .include('alsoItems', (items) => items.select('key'))
        .orderBy([(c) => c.name.asc(), (c) => c.id.asc()])
        .all();
      const missing = new Set(
        (await db.orm.public.ChecklistAnswer.where({ homeId, has: false }).all()).map((a) => a.key),
      );
      const byKey = new Map<string, ChecklistItem['components']>();
      for (const component of components) {
        const keys = catalogKeysFor({
          ...component,
          alsoCatalogKeys: component.alsoItems.map((i) => i.key),
        });
        for (const key of keys) {
          byKey.set(key, [
            ...(byKey.get(key) ?? []),
            { id: component.id, name: component.name, room: component.room },
          ]);
        }
      }
      const items: ChecklistItem[] = CATALOG.map((entry) => {
        const own = byKey.get(entry.key) ?? [];
        return {
          key: entry.key,
          name: entry.name,
          category: entry.category,
          lifeYears: entry.lifeYears,
          common: entry.common,
          status: own.length > 0 ? 'have' : missing.has(entry.key) ? 'missing' : 'unanswered',
          components: own,
        };
      });
      return {
        items,
        answered: items.filter((i) => i.status !== 'unanswered').length,
        total: items.length,
      };
    },

    /** Records that the home doesn't have an item, or clears that answer. */
    async setAnswer(
      userId: string,
      homeId: number,
      key: string,
      input: ChecklistAnswerInput,
    ): Promise<Checklist> {
      await requireAccess(userId, homeId, 'edit');
      await db.transaction(async (tx) => {
        await tx.orm.public.ChecklistAnswer.where({ homeId, key }).deleteAll();
        if (input.has === false) {
          await tx.orm.public.ChecklistAnswer.create({ homeId, key, has: false });
        }
      });
      return service.get(userId, homeId);
    },

    /**
     * Answers many items at once (for Claude walking through the checklist): an item the home
     * has becomes a component in each room named (rooms are matched by name or created), unless
     * one is already there; an item it doesn't have is recorded as such.
     */
    async answer(userId: string, homeId: number, answers: ChecklistAnswer[]): Promise<Checklist> {
      await requireAccess(userId, homeId, 'edit');
      const current = await service.get(userId, homeId);
      await db.transaction(async (tx) => {
        const rooms = await tx.orm.public.Room.where({ homeId }).select('id', 'name').all();
        const roomId = async (name: string) => {
          const match = rooms.find((r) => matchName(name, r.name) === 'exact');
          if (match) return match.id;
          const created = await tx.orm.public.Room.create({
            homeId,
            name: name.trim(),
            floor: null,
          });
          rooms.push({ id: created.id, name: created.name });
          return created.id;
        };
        for (const answer of answers) {
          const entry = catalogItem(answer.key);
          if (!entry) throw invalidReference(`“${answer.key}” isn’t on the home checklist`);
          await tx.orm.public.ChecklistAnswer.where({ homeId, key: entry.key }).deleteAll();
          if (!answer.has) {
            await tx.orm.public.ChecklistAnswer.create({ homeId, key: entry.key, has: false });
            continue;
          }
          const existing = current.items.find((i) => i.key === entry.key)?.components ?? [];
          const places: (string | null)[] = answer.rooms.length > 0 ? answer.rooms : [null];
          for (const place of places) {
            const id = place === null ? null : await roomId(place);
            const already = existing.some((c) =>
              place === null ? existing.length > 0 : c.room?.id === id,
            );
            if (already) continue;
            await tx.orm.public.Component.create({
              homeId,
              name: place !== null && places.length > 1 ? `${entry.name} (${place})` : entry.name,
              category: entry.category,
              roomId: id,
              location: null,
              catalogKey: entry.key,
              make: null,
              model: null,
              serialNumber: null,
              installedOn: null,
              expectedLifeYears: entry.lifeYears,
              warrantyExpiresOn: null,
              notes: null,
            });
          }
        }
      });
      return service.get(userId, homeId);
    },
  };
  return service;
}

export type ChecklistService = ReturnType<typeof createChecklistService>;
