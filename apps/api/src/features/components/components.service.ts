import type { Db } from '@app/db';
import {
  CategorySchema,
  ComponentActionSchema,
  ComponentConditionSchema,
  type Component,
  type ComponentCheck,
  type ComponentCheckInput,
  type AddComponentChecksInput,
  type ComponentRoomNotesInput,
  type ComponentDetail,
  type ComponentInput,
  type ComponentModelInput,
  type ComponentReplaceInput,
  type ComponentUnit,
  type ComponentWork,
  PlanStatusSchema,
  TandemSchema,
  circuitPosition,
  planCovers,
  planTerm,
  NAMEPLATE_EQUIPMENT,
  NAMEPLATE_FIELD_LABELS,
  catalogKeysFor,
  sortPhotos,
  unitForWork,
  type AddComponentPhotosInput,
  type AddComponentPhotosResult,
  type NameplateChange,
  type NameplateField,
  type ComponentPhoto,
  type ComponentPhotoInput,
} from '@app/shared';
import { HttpError, invalidReference, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';
import { checkPhotoLinks, componentPhotos, writeTags } from '../photos/photo-rows.ts';
import { replaceUnit } from './units.ts';

type ComponentRow = {
  id: number;
  name: string;
  category: string;
  room: { id: number; name: string } | null;
  location: string | null;
  catalogKey: string | null;
  make: string | null;
  model: string | null;
  serialNumber: string | null;
  manufacturedOn: string | null;
  installedOn: string | null;
  expectedLifeYears: number | null;
  warrantyExpiresOn: string | null;
  notes: string | null;
  condition: string;
  work: { project: { completedOn: string } | null }[];
  alsoItems: { key: string }[];
  checks: { doneOn: string | null }[];
};

/** The latest of some ISO dates (they sort as text), or null. */
const latest = (dates: string[]): string | null => dates.toSorted().at(-1) ?? null;

const toComponent = (row: ComponentRow): Component => ({
  id: row.id,
  name: row.name,
  category: CategorySchema.parse(row.category),
  room: row.room,
  location: row.location,
  catalogKey: row.catalogKey,
  alsoCatalogKeys: row.alsoItems.map((i) => i.key).toSorted(),
  condition: ComponentConditionSchema.parse(row.condition),
  openChecks: row.checks.filter((c) => c.doneOn === null).length,
  make: row.make,
  model: row.model,
  serialNumber: row.serialNumber,
  manufacturedOn: row.manufacturedOn,
  installedOn: row.installedOn,
  expectedLifeYears: row.expectedLifeYears,
  warrantyExpiresOn: row.warrantyExpiresOn,
  notes: row.notes,
  lastWorkOn: latest(row.work.flatMap((w) => (w.project ? [w.project.completedOn] : []))),
});

const toCheck = (row: {
  id: number;
  text: string;
  doneOn: string | null;
  answer: string | null;
}): ComponentCheck => ({ id: row.id, text: row.text, doneOn: row.doneOn, answer: row.answer });

/** A photo as listed, without which unit it was of. */
const withoutUnit = (photo: ComponentPhoto & { unitId: number | null }): ComponentPhoto => ({
  id: photo.id,
  kind: photo.kind,
  url: photo.url,
  caption: photo.caption,
  takenOn: photo.takenOn,
  component: photo.component,
  alsoShows: photo.alsoShows,
  room: photo.room,
});

/** Components: the parts of a house that get replaced, with what's installed now. */
export function createComponentsService(db: Db, requireAccess: RequireAccess) {
  const componentsOf = (homeId: number) =>
    db.orm.public.Component.where({ homeId })
      .include('room', (room) => room.select('id', 'name'))
      .include('work', (work) =>
        work.select('id').include('project', (project) => project.select('completedOn')),
      )
      .include('alsoItems', (items) => items.select('key'))
      .include('checks', (checks) => checks.select('doneOn'));

  async function checkRoom(homeId: number, roomId: number | null): Promise<void> {
    if (roomId === null) return;
    const room = await db.orm.public.Room.where({ homeId, id: roomId }).first();
    if (!room) throw invalidReference(`Room ${roomId} not found in this home`);
  }

  const fields = (input: ComponentInput) => ({
    name: input.name,
    category: input.category,
    roomId: input.roomId,
    location: input.location,
    catalogKey: input.catalogKey,
    make: input.make,
    model: input.model,
    serialNumber: input.serialNumber,
    manufacturedOn: input.manufacturedOn,
    installedOn: input.installedOn,
    expectedLifeYears: input.expectedLifeYears,
    warrantyExpiresOn: input.warrantyExpiresOn,
    notes: input.notes,
    condition: input.condition,
  });

  /** Sets the other checklist items a component counts for, when they're given. */
  async function writeAlsoItems(homeId: number, componentId: number, input: ComponentInput) {
    if (input.alsoCatalogKeys === undefined) return;
    await db.transaction(async (tx) => {
      await tx.orm.public.ComponentChecklistItem.where({ componentId }).deleteAll();
      for (const key of new Set(input.alsoCatalogKeys)) {
        if (key === input.catalogKey) continue;
        await tx.orm.public.ComponentChecklistItem.create({ homeId, componentId, key });
      }
    });
  }

  const service = {
    async list(userId: string, homeId: number): Promise<Component[]> {
      await requireAccess(userId, homeId, 'view');
      const rows = await componentsOf(homeId)
        .orderBy([(c) => c.name.asc(), (c) => c.id.asc()])
        .limit(2000)
        .all();
      return rows.map(toComponent);
    },

    async get(userId: string, homeId: number, id: number): Promise<ComponentDetail> {
      await requireAccess(userId, homeId, 'view');
      const row = await componentsOf(homeId).where({ id }).first();
      if (!row) throw notFound(`Component ${id} not found`);
      const links = await db.orm.public.ProjectComponent.where({ componentId: id })
        .include('project', (project) =>
          project
            .select('id', 'title', 'completedOn', 'costCents', 'invoiceNumber')
            .include('vendor', (vendor) => vendor.select('name')),
        )
        .all();
      const photos = await componentPhotos(db, homeId, id);
      const previousUnits: ComponentUnit[] = (
        await db.orm.public.ComponentUnit.where({ homeId, componentId: id })
          .orderBy([(u) => u.removedOn.desc(), (u) => u.id.desc()])
          .all()
      ).map((unit) => ({
        id: unit.id,
        make: unit.make,
        model: unit.model,
        serialNumber: unit.serialNumber,
        manufacturedOn: unit.manufacturedOn,
        photos: sortPhotos(photos.filter((p) => p.unitId === unit.id).map(withoutUnit)),
        installedOn: unit.installedOn,
        removedOn: unit.removedOn,
      }));
      const history: ComponentWork[] = links
        .flatMap((link) =>
          link.project
            ? [
                {
                  projectId: link.project.id,
                  title: link.project.title,
                  completedOn: link.project.completedOn,
                  action: ComponentActionSchema.parse(link.action),
                  vendorName: link.project.vendor?.name ?? null,
                  costCents: link.project.costCents,
                  invoiceNumber: link.project.invoiceNumber,
                  unitId: unitForWork(previousUnits, link.project.completedOn),
                },
              ]
            : [],
        )
        .toSorted(
          (a, b) => b.completedOn.localeCompare(a.completedOn) || b.projectId - a.projectId,
        );
      const planLinks = await db.orm.public.ServicePlanComponent.where({ componentId: id })
        .include('servicePlan', (plan) => plan.include('vendor', (vendor) => vendor.select('name')))
        .all();
      const on = new Date().toISOString().slice(0, 10);
      const servicePlans = planLinks.flatMap(({ servicePlan: plan }) => {
        if (!plan) return [];
        const dates = { ...plan, status: PlanStatusSchema.parse(plan.status) };
        if (dates.status !== 'active' || !planCovers(dates, on)) return [];
        return [
          {
            id: plan.id,
            name: plan.name,
            vendorName: plan.vendor?.name ?? null,
            renewsOn: planTerm(dates, on).renewsOn,
            autoRenew: plan.autoRenew,
          },
        ];
      });
      const feeds = await db.orm.public.CircuitComponent.where({ componentId: id })
        .include('circuit', (circuit) =>
          circuit.include('panel', (panel) => panel.select('id', 'name')),
        )
        .all();
      const poweredBy = feeds
        .flatMap(({ circuit }) => {
          if (!circuit?.panel) return [];
          const placement = {
            slot: circuit.slot,
            poles: circuit.poles,
            tandem: circuit.tandem ? TandemSchema.parse(circuit.tandem) : null,
          };
          return [
            {
              id: circuit.id,
              panel: { id: circuit.panel.id, name: circuit.panel.name },
              position: circuitPosition(placement),
              label: circuit.label,
              amps: circuit.amps,
              volts: circuit.poles > 1 ? 240 : 120,
            },
          ];
        })
        .toSorted((a, b) => a.panel.name.localeCompare(b.panel.name) || a.id - b.id);
      const checks = (
        await db.orm.public.ComponentCheck.where({ homeId, componentId: id })
          .orderBy([(c) => c.id.asc()])
          .all()
      )
        .map(toCheck)
        .toSorted((a, b) => Number(a.doneOn !== null) - Number(b.doneOn !== null));
      const roomNotes = (
        await db.orm.public.ComponentRoomNote.where({ homeId, componentId: id })
          .include('room', (room) => room.select('id', 'name'))
          .all()
      )
        .flatMap((n) =>
          n.room ? [{ room: { id: n.room.id, name: n.room.name }, note: n.note }] : [],
        )
        .toSorted((a, b) => a.room.name.localeCompare(b.room.name));
      return {
        ...toComponent(row),
        roomNotes,
        checks,
        poweredBy,
        photos: sortPhotos(photos.filter((p) => p.unitId === null).map(withoutUnit)),
        history,
        previousUnits,
        servicePlans,
      };
    },

    async create(userId: string, homeId: number, input: ComponentInput): Promise<ComponentDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkRoom(homeId, input.roomId);
      const row = await db.orm.public.Component.create({
        homeId,
        ...fields(input),
        condition: input.condition ?? 'working',
      });
      await writeAlsoItems(homeId, row.id, input);
      return service.get(userId, homeId, row.id);
    },

    async update(
      userId: string,
      homeId: number,
      id: number,
      input: ComponentInput,
    ): Promise<ComponentDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkRoom(homeId, input.roomId);
      const row = await db.orm.public.Component.where({ homeId, id }).update({
        ...fields(input),
        // A component stays on the checklist unless it's given another item.
        catalogKey: input.catalogKey ?? undefined,
      });
      if (!row) throw notFound(`Component ${id} not found`);
      await writeAlsoItems(homeId, id, input);
      return service.get(userId, homeId, id);
    },

    /**
     * Changes only the fields given (a field left out keeps its value; null clears it). For
     * Claude, which can't be trusted to send back every field.
     */
    async patch(
      userId: string,
      homeId: number,
      id: number,
      changes: Partial<ComponentInput>,
    ): Promise<ComponentDetail> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.Component.where({ homeId, id }).first();
      if (!row) throw notFound(`Component ${id} not found`);
      const given = Object.fromEntries(
        Object.entries(changes).filter(([, value]) => value !== undefined),
      );
      return service.update(userId, homeId, id, {
        name: row.name,
        category: CategorySchema.parse(row.category),
        roomId: row.roomId,
        location: row.location,
        catalogKey: row.catalogKey,
        make: row.make,
        model: row.model,
        serialNumber: row.serialNumber,
        manufacturedOn: row.manufacturedOn,
        installedOn: row.installedOn,
        expectedLifeYears: row.expectedLifeYears,
        warrantyExpiresOn: row.warrantyExpiresOn,
        notes: row.notes,
        condition: ComponentConditionSchema.parse(row.condition),
        ...given,
      });
    },

    /** Fills in the model number, leaving the rest as it is. */
    async setModel(
      userId: string,
      homeId: number,
      id: number,
      input: ComponentModelInput,
    ): Promise<ComponentDetail> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.Component.where({ homeId, id }).update({
        model: input.model,
      });
      if (!row) throw notFound(`Component ${id} not found`);
      return service.get(userId, homeId, id);
    },

    /**
     * A new unit took the component's place: the current details are archived as a previous
     * unit, and work dated before the replacement stays with it.
     */
    async replace(
      userId: string,
      homeId: number,
      id: number,
      input: ComponentReplaceInput,
    ): Promise<ComponentDetail> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.Component.where({ homeId, id }).first();
      if (!row) throw notFound(`Component ${id} not found`);
      if (row.installedOn !== null && row.installedOn >= input.replacedOn) {
        throw new HttpError(
          400,
          'validation_error',
          `The current unit was installed on ${row.installedOn}; a replacement must be later`,
        );
      }
      await db.transaction((tx) => replaceUnit(tx, homeId, id, input));
      return service.get(userId, homeId, id);
    },

    /**
     * Adds photos of the unit installed now (skipping links already attached) and fills in what
     * was read off the nameplate.
     */
    async addPhotos(
      userId: string,
      homeId: number,
      id: number,
      input: AddComponentPhotosInput,
    ): Promise<AddComponentPhotosResult> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.Component.where({ homeId, id }).first();
      if (!row) throw notFound(`Component ${id} not found`);
      const replaced: NameplateChange[] = [];
      const today = new Date().toISOString().slice(0, 10);
      for (const photo of input.photos) await checkPhotoLinks(db, homeId, photo);
      await db.transaction(async (tx) => {
        for (const { alsoComponentIds, ...photo } of input.photos) {
          // A link already in the home (another component's photo, or a room's) is tagged
          // with this component instead of being kept twice.
          const existing = await tx.orm.public.ComponentPhoto.where({
            homeId,
            url: photo.url,
          }).first();
          if (existing) {
            if (existing.componentId === id) continue;
            if (existing.componentId === null) {
              await tx.orm.public.ComponentPhoto.where({ id: existing.id }).update({
                componentId: id,
              });
            } else {
              const tagged = await tx.orm.public.ComponentPhotoTag.where({
                photoId: existing.id,
                componentId: id,
              }).first();
              if (!tagged) {
                await tx.orm.public.ComponentPhotoTag.create({
                  photoId: existing.id,
                  componentId: id,
                });
              }
            }
            continue;
          }
          const created = await tx.orm.public.ComponentPhoto.create({
            homeId,
            componentId: id,
            unitId: null,
            ...photo,
          });
          await writeTags(tx, created, alsoComponentIds ?? []);
        }
        const read = input.nameplate;
        if (!read) return;
        // Only what was read; anything not legible stays as it was.
        const filled = Object.fromEntries(
          Object.entries(read).filter(([, value]) => value !== null),
        );
        // A different value already there is kept in the notes, and reported, so a misread
        // never silently replaces a correct value.
        for (const field of Object.keys(NAMEPLATE_FIELD_LABELS) as NameplateField[]) {
          const previous = row[field];
          const value = read[field];
          if (previous !== null && value !== null && previous !== value) {
            replaced.push({ field, previous, value });
          }
        }
        const note = replaced
          .map(
            (c) =>
              `${NAMEPLATE_FIELD_LABELS[c.field]} was “${c.previous}” before the nameplate photo of ${today}.`,
          )
          .join(' ');
        if (Object.keys(filled).length > 0 || note) {
          await tx.orm.public.Component.where({ homeId, id }).update({
            ...filled,
            ...(note ? { notes: [row.notes, note].filter(Boolean).join('\n') } : {}),
          });
        }
      });
      return { ...(await service.get(userId, homeId, id)), replaced };
    },

    async updatePhoto(
      userId: string,
      homeId: number,
      id: number,
      photoId: number,
      input: ComponentPhotoInput,
    ): Promise<ComponentDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkPhotoLinks(db, homeId, input);
      const { alsoComponentIds, ...fields } = input;
      const shown = (await componentPhotos(db, homeId, id)).some((p) => p.id === photoId);
      if (!shown) throw notFound(`Photo ${photoId} not found`);
      await db.transaction(async (tx) => {
        const row = await tx.orm.public.ComponentPhoto.where({ homeId, id: photoId }).update(
          fields,
        );
        if (row && alsoComponentIds !== undefined) await writeTags(tx, row, alsoComponentIds);
      });
      return service.get(userId, homeId, id);
    },

    /**
     * Takes a photo off a component: deletes it if it's the component's own, or drops the tag
     * if it only shows this component too (it stays on the others).
     */
    async removePhoto(userId: string, homeId: number, id: number, photoId: number) {
      await requireAccess(userId, homeId, 'edit');
      const photo = await db.orm.public.ComponentPhoto.where({ homeId, id: photoId }).first();
      if (photo && photo.componentId !== id) {
        const untagged = await db.orm.public.ComponentPhotoTag.where({
          photoId,
          componentId: id,
        }).deleteAll();
        if (untagged.length > 0) return;
      }
      const deleted = await db.orm.public.ComponentPhoto.where({
        homeId,
        componentId: id,
        id: photoId,
      }).delete();
      if (!deleted) throw notFound(`Photo ${photoId} not found`);
    },

    /** Sets a whole-house component's notes for some rooms; an empty note removes one. */
    async setRoomNotes(
      userId: string,
      homeId: number,
      id: number,
      input: ComponentRoomNotesInput,
    ): Promise<ComponentDetail> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.Component.where({ homeId, id }).first();
      if (!row) throw notFound(`Component ${id} not found`);
      for (const { roomId } of input.rooms) await checkRoom(homeId, roomId);
      await db.transaction(async (tx) => {
        for (const { roomId, note } of input.rooms) {
          await tx.orm.public.ComponentRoomNote.where({ componentId: id, roomId }).deleteAll();
          if (note) {
            await tx.orm.public.ComponentRoomNote.create({ homeId, componentId: id, roomId, note });
          }
        }
      });
      return service.get(userId, homeId, id);
    },

    /** Major equipment (by checklist item) with no nameplate photo of the unit installed now. */
    async withoutNameplate(userId: string, homeId: number): Promise<Component[]> {
      const components = await service.list(userId, homeId);
      const withPlate = new Set(
        (
          await db.orm.public.ComponentPhoto.where({ homeId, kind: 'nameplate' })
            .where((p) => p.unitId.isNull())
            .select('componentId')
            .all()
        ).map((p) => p.componentId),
      );
      return components.filter(
        (c) =>
          catalogKeysFor(c).some((key) => NAMEPLATE_EQUIPMENT.has(key)) && !withPlate.has(c.id),
      );
    },

    /** Adds things to check on a component next time. */
    async addChecks(
      userId: string,
      homeId: number,
      id: number,
      input: AddComponentChecksInput,
    ): Promise<ComponentDetail> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.Component.where({ homeId, id }).first();
      if (!row) throw notFound(`Component ${id} not found`);
      await db.transaction(async (tx) => {
        for (const check of input.checks) {
          await tx.orm.public.ComponentCheck.create({
            homeId,
            componentId: id,
            text: check.text,
            doneOn: null,
            answer: null,
          });
        }
      });
      return service.get(userId, homeId, id);
    },

    /** Changes a check: what it is, and when it was done and what was found. */
    async updateCheck(
      userId: string,
      homeId: number,
      id: number,
      checkId: number,
      input: ComponentCheckInput,
    ): Promise<ComponentCheck> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.ComponentCheck.where({
        homeId,
        componentId: id,
        id: checkId,
      }).update(input);
      if (!row) throw notFound(`Check ${checkId} not found`);
      return toCheck(row);
    },

    /** Changes only the fields given (for Claude). */
    async patchCheck(
      userId: string,
      homeId: number,
      id: number,
      checkId: number,
      changes: Partial<ComponentCheckInput>,
    ): Promise<ComponentCheck> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.ComponentCheck.where({
        homeId,
        componentId: id,
        id: checkId,
      }).first();
      if (!row) throw notFound(`Check ${checkId} not found`);
      const given = Object.fromEntries(
        Object.entries(changes).filter(([, value]) => value !== undefined),
      );
      return service.updateCheck(userId, homeId, id, checkId, {
        text: row.text,
        doneOn: row.doneOn,
        answer: row.answer,
        ...given,
      });
    },

    async removeCheck(userId: string, homeId: number, id: number, checkId: number) {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.ComponentCheck.where({
        homeId,
        componentId: id,
        id: checkId,
      }).delete();
      if (!deleted) throw notFound(`Check ${checkId} not found`);
    },

    /** Open checks across the home, oldest first, with their components. */
    async openChecks(userId: string, homeId: number) {
      await requireAccess(userId, homeId, 'view');
      const rows = await db.orm.public.ComponentCheck.where({ homeId })
        .where((c) => c.doneOn.isNull())
        .include('component', (component) => component.select('id', 'name'))
        .orderBy([(c) => c.id.asc()])
        .all();
      return rows.flatMap((row) =>
        row.component
          ? [{ check: toCheck(row), component: { id: row.component.id, name: row.component.name } }]
          : [],
      );
    },

    /** Deletes the component; the projects that touched it stay. */
    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.Component.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Component ${id} not found`);
    },
  };
  return service;
}

export type ComponentsService = ReturnType<typeof createComponentsService>;
