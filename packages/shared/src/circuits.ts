import { z } from 'zod';
import { IdSchema, optionalDate, optionalInt, optionalText, requiredText } from './common.ts';
import { catalogKeyFor } from './checklist.ts';

/** What kind of breaker it is: GFCI and AFCI ones have a test button. */
export const BREAKER_TYPES = ['standard', 'gfci', 'afci', 'dual'] as const;
export const BreakerTypeSchema = z.enum(BREAKER_TYPES, 'Choose the kind of breaker');
export type BreakerType = z.infer<typeof BreakerTypeSchema>;

export const BREAKER_TYPE_LABELS: Record<BreakerType, string> = {
  standard: 'Standard',
  gfci: 'GFCI',
  afci: 'AFCI',
  dual: 'Dual function (AFCI + GFCI)',
};

/** A tandem (half-size) breaker shares its slot with another: the top (A) or bottom (B) half. */
export const TANDEM_HALVES = ['A', 'B'] as const;
export const TandemSchema = z.enum(TANDEM_HALVES, 'Choose A or B');

/** An electrical panel or subpanel: the components that have a circuit directory. */
export const isPanel = (component: { name: string; catalogKey: string | null }) =>
  catalogKeyFor(component) === 'electrical_panel';

type Placement = { slot: number; poles: number; tandem: 'A' | 'B' | null };

/**
 * Panels number their slots odd down the left, even down the right, so a 2-pole breaker
 * at slot 1 also takes slot 3.
 */
export const slotsOf = ({ slot, poles }: Placement) =>
  Array.from({ length: poles }, (_, i) => slot + 2 * i);

/** How the panel shows the breaker: "7", "1/3" (2-pole), "14A" (tandem). */
export const circuitPosition = (circuit: Placement) =>
  circuit.tandem ? `${circuit.slot}${circuit.tandem}` : slotsOf(circuit).join('/');

/** Whether two breakers would take the same space (tandem halves can share a slot). */
export const circuitsOverlap = (a: Placement, b: Placement) =>
  slotsOf(a).some((slot) => slotsOf(b).includes(slot)) &&
  !(a.tandem && b.tandem && a.tandem !== b.tandem);

/** Sorts breakers the way the panel reads: by slot, then tandem half. */
export const byPosition = (a: Placement, b: Placement) =>
  a.slot - b.slot || (a.tandem ?? '').localeCompare(b.tandem ?? '');

const Ref = z.object({ id: z.number().int(), name: z.string() });

export const CircuitSchema = z.object({
  id: z.number().int(),
  panel: Ref,
  /** The first slot it takes. */
  slot: z.number().int(),
  /** 1 (120 V) or 2 (240 V: a double breaker taking two slots). */
  poles: z.number().int(),
  tandem: TandemSchema.nullable(),
  /** "7", "1/3" or "14A", as it'd be written on the panel. */
  position: z.string(),
  volts: z.number().int(),
  amps: z.number().int().nullable(),
  breakerType: BreakerTypeSchema,
  /** What it's labelled, e.g. "Kitchen counter outlets". */
  label: z.string(),
  notes: z.string().nullable(),
  /** When someone switched it off to see what it powers; null while it's copied from a label. */
  testedOn: z.iso.date().nullable(),
  rooms: z.array(Ref),
  /** Components it powers. A panel among them is a subpanel this breaker feeds. */
  components: z.array(Ref.extend({ isPanel: z.boolean() })),
});
export type Circuit = z.infer<typeof CircuitSchema>;

/** Where a component gets its power: a breaker in a panel. */
export const CircuitRefSchema = z.object({
  id: z.number().int(),
  panel: Ref,
  position: z.string(),
  label: z.string(),
  amps: z.number().int().nullable(),
  volts: z.number().int(),
});
export type CircuitRef = z.infer<typeof CircuitRefSchema>;

/** GET /homes/:homeId/components/:id/circuits: a panel's directory. */
export const PanelDirectorySchema = z.object({
  panel: Ref.extend({ room: Ref.nullable() }),
  /** For a subpanel: the breaker in another panel that feeds it. */
  fedBy: CircuitRefSchema.nullable(),
  /** In panel order. */
  circuits: z.array(CircuitSchema),
  /** How many breakers no one has tested yet. */
  untested: z.number().int(),
});
export type PanelDirectory = z.infer<typeof PanelDirectorySchema>;

const ids = z.array(IdSchema).max(50);
const poles = z.preprocess(
  (value) => (typeof value === 'string' ? Number(value) : value),
  z.union([z.literal(1), z.literal(2)], 'A breaker takes 1 or 2 slots'),
);
const tandem = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  TandemSchema.nullable(),
);

/** A breaker's details, unchecked (see CircuitInputSchema). */
export const circuitFields = {
  slot: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() ? Number(value) : value),
    z
      .number('Enter the slot number')
      .int('Enter a whole number')
      .min(1, 'Slots start at 1')
      .max(84, 'At most 84'),
  ),
  poles: poles.default(1),
  tandem: tandem.default(null),
  amps: optionalInt(5, 400),
  breakerType: BreakerTypeSchema.default('standard'),
  label: requiredText(120, 'Say what it powers'),
  notes: optionalText(500),
  testedOn: optionalDate,
  roomIds: ids.default([]),
  componentIds: ids.default([]),
};

/** A tandem breaker is a single-pole half slot. */
export const tandemIsSinglePole = (c: { tandem: string | null; poles: number }) =>
  !(c.tandem && c.poles !== 1);

export const CircuitInputSchema = z.object(circuitFields).refine(tandemIsSinglePole, {
  message: 'A tandem breaker takes half of one slot',
  path: ['tandem'],
});
export type CircuitInput = z.infer<typeof CircuitInputSchema>;
export type CircuitInputForm = z.input<typeof CircuitInputSchema>;

/** Changes to a breaker: only the fields given change (no defaults fill the rest). */
export const CircuitPatchSchema = z
  .object({
    ...circuitFields,
    poles,
    tandem,
    breakerType: BreakerTypeSchema,
    roomIds: ids,
    componentIds: ids,
  })
  .partial();
export type CircuitPatch = z.infer<typeof CircuitPatchSchema>;

/**
 * POST /homes/:homeId/components/:id/circuits: one or many breakers (a whole directory copied
 * from the panel door). Refused if any two would take the same slot.
 */
export const AddCircuitsInputSchema = z.object({
  circuits: z.array(CircuitInputSchema).min(1, 'Add at least one breaker').max(84),
});
export type AddCircuitsInput = z.infer<typeof AddCircuitsInputSchema>;

/** GET /homes/:homeId/circuits filters: which breakers power a room or component, or match text. */
export const CircuitListQuerySchema = z.object({
  panelId: IdSchema.optional(),
  roomId: IdSchema.optional(),
  componentId: IdSchema.optional(),
  /** Words in the label or notes ("freezer"). */
  q: z.string().trim().max(100).optional(),
});
export type CircuitListQuery = z.infer<typeof CircuitListQuerySchema>;

/** A panel's directory status, for the to-do list. */
export const PanelStatusSchema = z.object({
  panel: Ref,
  circuits: z.number().int(),
  untested: z.number().int(),
});
export type PanelStatus = z.infer<typeof PanelStatusSchema>;
