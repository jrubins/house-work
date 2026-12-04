import { z } from 'zod';
import {
  CategorySchema,
  IdSchema,
  optionalDate,
  optionalId,
  optionalInt,
  optionalText,
  requiredDate,
  requiredText,
} from './common.ts';
import { CATALOG, CatalogKeySchema } from './checklist.ts';
import { CircuitRefSchema } from './circuits.ts';
import { ComponentPhotoSchema, NameplateChangeSchema } from './photos.ts';

/** How a project touched a component. */
export const COMPONENT_ACTIONS = [
  'replaced',
  'installed',
  'repaired',
  'serviced',
  'inspected',
  'moved',
  'removed',
  'retired',
] as const;
export const ComponentActionSchema = z.enum(COMPONENT_ACTIONS, 'Choose what was done');
export type ComponentAction = z.infer<typeof ComponentActionSchema>;

export const COMPONENT_ACTION_LABELS: Record<ComponentAction, string> = {
  replaced: 'Replaced',
  installed: 'Installed',
  repaired: 'Repaired',
  serviced: 'Serviced',
  inspected: 'Inspected',
  moved: 'Moved',
  removed: 'Removed',
  retired: 'Retired',
};

/** Whether it works: a dead fan shouldn't look like a working one. */
export const COMPONENT_CONDITIONS = ['working', 'needs_repair', 'not_working'] as const;
export const ComponentConditionSchema = z.enum(COMPONENT_CONDITIONS, 'Choose whether it works');
export type ComponentCondition = z.infer<typeof ComponentConditionSchema>;

export const COMPONENT_CONDITION_LABELS: Record<ComponentCondition, string> = {
  working: 'Working',
  needs_repair: 'Needs repair',
  not_working: 'Not working',
};

/** Something to look into on a component next time, and what was found. */
export const ComponentCheckSchema = z.object({
  id: z.number().int(),
  text: z.string(),
  /** When it was checked; null while it's open. */
  doneOn: z.iso.date().nullable(),
  answer: z.string().nullable(),
});
export type ComponentCheck = z.infer<typeof ComponentCheckSchema>;

export const ComponentSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  category: CategorySchema,
  room: z.object({ id: z.number().int(), name: z.string() }).nullable(),
  /** Where in the room it is ("basement utility closet"). */
  location: z.string().nullable(),
  /** The home checklist item it is (e.g. "furnace"), if any. */
  catalogKey: z.string().nullable(),
  /** Other checklist items it also counts for (a smoke and CO detector in one). */
  alsoCatalogKeys: z.array(z.string()),
  condition: ComponentConditionSchema,
  /** Things still to check on it. */
  openChecks: z.number().int(),
  make: z.string().nullable(),
  model: z.string().nullable(),
  serialNumber: z.string().nullable(),
  /** From the nameplate: when the unit was made. */
  manufacturedOn: z.iso.date().nullable(),
  installedOn: z.iso.date().nullable(),
  expectedLifeYears: z.number().int().nullable(),
  warrantyExpiresOn: z.iso.date().nullable(),
  notes: z.string().nullable(),
  /** The date of the most recent project that touched it. */
  lastWorkOn: z.iso.date().nullable(),
});
export type Component = z.infer<typeof ComponentSchema>;

/** One entry in a component's history: a project that touched it. */
export const ComponentWorkSchema = z.object({
  projectId: z.number().int(),
  title: z.string(),
  completedOn: z.iso.date(),
  action: ComponentActionSchema,
  vendorName: z.string().nullable(),
  costCents: z.number().int().nullable(),
  invoiceNumber: z.string().nullable(),
  /** The archived unit this work was done on, or null for the unit installed now. */
  unitId: z.number().int().nullable(),
});
export type ComponentWork = z.infer<typeof ComponentWorkSchema>;

/** A unit that used to fill the component's place, archived when it was replaced. */
export const ComponentUnitSchema = z.object({
  id: z.number().int(),
  make: z.string().nullable(),
  model: z.string().nullable(),
  serialNumber: z.string().nullable(),
  manufacturedOn: z.iso.date().nullable(),
  installedOn: z.iso.date().nullable(),
  removedOn: z.iso.date(),
  /** Its photos, kept with it when it was replaced (nameplate first). */
  photos: z.array(ComponentPhotoSchema),
});
export type ComponentUnit = z.infer<typeof ComponentUnitSchema>;

export const ComponentDetailSchema = ComponentSchema.extend({
  /** Newest first. */
  history: z.array(ComponentWorkSchema),
  /** Its details room by room, for a whole-house component (Windows, Ductwork), by room. */
  roomNotes: z.array(
    z.object({ room: z.object({ id: z.number().int(), name: z.string() }), note: z.string() }),
  ),
  /** Things to check, open ones first. */
  checks: z.array(ComponentCheckSchema),
  /** Photos of the unit installed now, and others it's tagged in; nameplate first. */
  photos: z.array(ComponentPhotoSchema),
  /** Units it replaced, most recently removed first. */
  previousUnits: z.array(ComponentUnitSchema),
  /** The breakers that power it. */
  poweredBy: z.array(CircuitRefSchema),
  /** Active service plans covering it, with when each renews or ends. */
  servicePlans: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      vendorName: z.string().nullable(),
      renewsOn: z.iso.date().nullable(),
      autoRenew: z.boolean(),
    }),
  ),
});
export type ComponentDetail = z.infer<typeof ComponentDetailSchema>;

export const ComponentInputSchema = z.object({
  name: requiredText(120, 'Give the component a name'),
  category: CategorySchema,
  roomId: optionalId,
  location: optionalText(120),
  /** The home checklist item it is (e.g. "furnace"). */
  catalogKey: optionalText(40).refine(
    (key) => key === null || CATALOG.some((item) => item.key === key),
    'Not an item on the home checklist',
  ),
  /** Other checklist items it also is; left out, they stay as they are. */
  alsoCatalogKeys: z.array(CatalogKeySchema).max(10).optional(),
  /** Left out: working for a new component, unchanged for an existing one. */
  condition: ComponentConditionSchema.optional(),
  make: optionalText(120),
  model: optionalText(120),
  serialNumber: optionalText(120),
  manufacturedOn: optionalDate,
  installedOn: optionalDate,
  expectedLifeYears: optionalInt(1, 150),
  warrantyExpiresOn: optionalDate,
  notes: optionalText(2000),
});
export type ComponentInput = z.infer<typeof ComponentInputSchema>;
export type ComponentInputForm = z.input<typeof ComponentInputSchema>;

/** PUT /homes/:homeId/components/:id/model: fill in a missing model number. */
export const ComponentModelInputSchema = z.object({
  model: requiredText(120, 'Enter the model number'),
});
export type ComponentModelInput = z.infer<typeof ComponentModelInputSchema>;
export type ComponentModelInputForm = z.input<typeof ComponentModelInputSchema>;

/**
 * POST /homes/:homeId/components/:id/replace: a new unit took this component's place. The
 * current make, model, serial number and install date are archived as a previous unit.
 */
export const ComponentReplaceInputSchema = z.object({
  replacedOn: requiredDate,
  make: optionalText(120),
  model: optionalText(120),
  serialNumber: optionalText(120),
});
export type ComponentReplaceInput = z.infer<typeof ComponentReplaceInputSchema>;
export type ComponentReplaceInputForm = z.input<typeof ComponentReplaceInputSchema>;

/**
 * Which unit some work was done on: the first archived unit removed after the work's date,
 * or null (the unit installed now). Work on the day of a replacement belongs to the new unit.
 */
export function unitForWork(
  units: readonly Pick<ComponentUnit, 'id' | 'removedOn'>[],
  completedOn: string,
): number | null {
  const after = units.filter((unit) => completedOn < unit.removedOn);
  return after.toSorted((a, b) => a.removedOn.localeCompare(b.removedOn))[0]?.id ?? null;
}

/**
 * The reply to adding photos: the component, and any value the nameplate replaced (the old
 * value is also kept in the component's notes).
 */
export const AddComponentPhotosResultSchema = ComponentDetailSchema.extend({
  replaced: z.array(NameplateChangeSchema),
});
export type AddComponentPhotosResult = z.infer<typeof AddComponentPhotosResultSchema>;

/** POST /homes/:homeId/components/:id/checks: things to look into next time. */
export const AddComponentChecksInputSchema = z.object({
  checks: z
    .array(z.object({ text: requiredText(300, 'Say what to check') }))
    .min(1, 'Add at least one thing to check')
    .max(30),
});
export type AddComponentChecksInput = z.infer<typeof AddComponentChecksInputSchema>;

/** PUT /homes/:homeId/components/:id/checks/:checkId: what was found, and when. */
export const ComponentCheckInputSchema = z.object({
  text: requiredText(300, 'Say what to check'),
  doneOn: optionalDate,
  answer: optionalText(1000),
});
export type ComponentCheckInput = z.infer<typeof ComponentCheckInputSchema>;
export type ComponentCheckInputForm = z.input<typeof ComponentCheckInputSchema>;

export const ComponentCheckParamsSchema = z.object({
  homeId: z.coerce.number().int().positive(),
  id: z.coerce.number().int().positive(),
  checkId: z.coerce.number().int().positive(),
});

/**
 * PUT /homes/:homeId/components/:id/rooms: a whole-house component's notes room by room. Each
 * replaces that room's note; an empty note removes it. Other rooms stay as they are.
 */
export const ComponentRoomNotesInputSchema = z.object({
  rooms: z
    .array(z.object({ roomId: IdSchema, note: optionalText(1000) }))
    .min(1, 'Give at least one room')
    .max(50),
});
export type ComponentRoomNotesInput = z.infer<typeof ComponentRoomNotesInputSchema>;
