import { z } from 'zod';
import {
  CategorySchema,
  optionalDate,
  optionalId,
  optionalInt,
  optionalText,
  requiredDate,
  requiredText,
} from './common.ts';
import { CATALOG } from './checklist.ts';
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

export const ComponentSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  category: CategorySchema,
  room: z.object({ id: z.number().int(), name: z.string() }).nullable(),
  /** Where in the room it is ("basement utility closet"). */
  location: z.string().nullable(),
  /** The home checklist item it is (e.g. "furnace"), if any. */
  catalogKey: z.string().nullable(),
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
  /** Photos of the unit installed now, nameplate first. */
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
