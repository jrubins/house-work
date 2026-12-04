import { z } from 'zod';
import { CategorySchema, type Category } from './common.ts';

interface CatalogItem {
  key: string;
  name: string;
  category: Category;
  /** Typical life in years, used as the component's expected life. */
  lifeYears: number | null;
  /** Names it goes by, to recognise components added before the checklist (lowercase). */
  aliases: readonly string[];
  /** Most homes have it (shown first in its category). */
  common: boolean;
}

const item = (
  key: string,
  name: string,
  category: Category,
  lifeYears: number | null,
  aliases: readonly string[] = [],
  common = true,
): CatalogItem => ({
  key,
  name,
  category,
  lifeYears,
  aliases: [name.toLowerCase(), ...aliases],
  common,
});

/**
 * Things most houses have, for the home checklist. Typical lifespans are rough industry
 * figures, a starting point the owner can change on each component.
 */
export const CATALOG: readonly CatalogItem[] = [
  // Heating and cooling
  item('furnace', 'Furnace', 'hvac', 20, ['gas furnace', 'forced air']),
  item('central_ac', 'Central air conditioner', 'hvac', 15, [
    'air conditioner',
    'ac unit',
    'a/c',
    'condenser',
  ]),
  item('heat_pump', 'Heat pump', 'hvac', 15, ['mini split', 'mini-split', 'ductless']),
  item('boiler', 'Boiler', 'hvac', 25, ['radiator'], false),
  item('thermostat', 'Thermostat', 'hvac', 10, ['nest', 'ecobee']),
  item('humidifier', 'Whole-house humidifier', 'hvac', 10, ['humidifier'], false),
  item('dehumidifier', 'Dehumidifier', 'hvac', 8, [], false),
  item(
    'air_purifier',
    'Air filtration or ERV',
    'hvac',
    15,
    ['erv', 'hrv', 'air purifier', 'air cleaner', 'media filter'],
    false,
  ),
  item('ductwork', 'Ductwork', 'hvac', 30, ['ducts'], false),
  item(
    'fireplace',
    'Fireplace or chimney',
    'hvac',
    null,
    ['fireplace', 'chimney', 'wood stove'],
    false,
  ),
  // Plumbing
  item('water_heater', 'Water heater', 'plumbing', 12, ['hot water heater', 'tankless']),
  item('sump_pump', 'Sump pump', 'plumbing', 10),
  item('backup_sump_pump', 'Backup sump pump', 'plumbing', 10, [
    'battery backup sump',
    'backup pump',
    'water-powered backup',
  ]),
  item(
    'ejector_pump',
    'Sewage ejector pump',
    'plumbing',
    10,
    ['ejector pump', 'sewage pump'],
    false,
  ),
  item('water_softener', 'Water softener', 'plumbing', 15, ['softener'], false),
  item(
    'water_filter',
    'Water filtration',
    'plumbing',
    10,
    ['reverse osmosis', 'water filter', 'whole-house filter'],
    false,
  ),
  item('main_shutoff', 'Main water shut-off', 'plumbing', null, [
    'shutoff',
    'shut-off valve',
    'main valve',
  ]),
  item('sewer_line', 'Sewer line', 'plumbing', 50, ['sewer', 'lateral'], false),
  item('well_pump', 'Well pump', 'plumbing', 15, ['well'], false),
  item('septic', 'Septic system', 'plumbing', 30, ['septic'], false),
  item('outdoor_spigots', 'Outdoor spigots', 'plumbing', null, ['hose bib', 'spigot', 'sillcock']),
  item('toilets', 'Toilets', 'plumbing', 25, ['toilet', 'commode', 'wc']),
  item('sinks_faucets', 'Sinks and faucets', 'plumbing', 15, [
    'sink',
    'faucet',
    'faucets',
    'vanity faucet',
    'kitchen faucet',
  ]),
  item('shower_valves', 'Shower and tub valves', 'plumbing', 20, [
    'shower valve',
    'tub valve',
    'mixing valve',
    'shower faucet',
    'tub faucet',
    'shower',
  ]),
  item('sprinklers', 'Lawn sprinkler system', 'plumbing', 20, ['irrigation', 'sprinkler'], false),
  // Electrical and safety
  item('electrical_panel', 'Electrical panel', 'electrical', 40, [
    'breaker panel',
    'breaker box',
    'panel',
    'subpanel',
  ]),
  item('smoke_detectors', 'Smoke detectors', 'electrical', 10, ['smoke alarm', 'smoke detector']),
  item('co_detectors', 'Carbon monoxide detectors', 'electrical', 7, [
    'co detector',
    'carbon monoxide',
    'co alarm',
  ]),
  item('generator', 'Generator', 'electrical', 20, ['standby generator'], false),
  item('solar', 'Solar panels', 'electrical', 25, ['solar', 'inverter'], false),
  item('ev_charger', 'EV charger', 'electrical', 15, ['car charger', 'wall connector'], false),
  item(
    'security_system',
    'Security system',
    'electrical',
    10,
    ['alarm system', 'cameras', 'doorbell camera'],
    false,
  ),
  item('radon_fan', 'Radon mitigation fan', 'electrical', 10, ['radon'], false),
  item('ceiling_fans', 'Ceiling fans', 'electrical', 15, ['ceiling fan'], false),
  item('bath_exhaust_fans', 'Bathroom exhaust fans', 'electrical', 10, [
    'exhaust fan',
    'bath fan',
    'bathroom fan',
    'vent fan',
    'ventilation fan',
  ]),
  item('gfci_outlets', 'GFCI outlets', 'electrical', 15, ['gfci', 'gfi', 'gfci outlet']),
  item('light_fixtures', 'Light fixtures', 'electrical', 20, [
    'light fixture',
    'light',
    'lights',
    'lighting',
    'chandelier',
    'sconce',
    'pendant',
    'vanity light',
  ]),
  // Roof and exterior
  item('roof', 'Roof', 'roof_exterior', 25, ['shingles', 'roofing']),
  item('gutters', 'Gutters and downspouts', 'roof_exterior', 25, ['gutter', 'downspout']),
  item('siding', 'Siding', 'roof_exterior', 30, ['exterior cladding']),
  item('windows', 'Windows', 'roof_exterior', 25, ['window']),
  item(
    'window_coverings',
    'Window shades and blinds',
    'finishes',
    10,
    [
      'window shade',
      'window shades',
      'window blinds',
      'window treatments',
      'window coverings',
      'shades',
      'blinds',
      'curtains',
      'drapes',
    ],
    false,
  ),
  item('exterior_doors', 'Exterior doors', 'roof_exterior', 30, [
    'front door',
    'back door',
    'entry door',
    'patio door',
    'sliding door',
  ]),
  item('garage_door', 'Garage door', 'roof_exterior', 20, [], false),
  item('garage_door_opener', 'Garage door opener', 'roof_exterior', 12, ['garage opener'], false),
  item('deck', 'Deck or patio', 'roof_exterior', 20, ['deck', 'patio', 'porch'], false),
  item('driveway', 'Driveway', 'roof_exterior', 25, [], false),
  item('fence', 'Fence', 'roof_exterior', 20, [], false),
  item('foundation', 'Foundation', 'roof_exterior', null, ['basement walls', 'waterproofing']),
  // Finishes
  item('flooring', 'Flooring', 'finishes', 25, [
    'floors',
    'hardwood',
    'carpet',
    'tile floor',
    'lvp',
  ]),
  item('countertops', 'Countertops', 'finishes', 25, ['countertop', 'counters']),
  item('cabinets', 'Cabinets', 'finishes', 30, ['cabinetry']),
  item('insulation', 'Insulation', 'finishes', null, ['attic insulation'], false),
  // Appliances
  item('refrigerator', 'Refrigerator', 'appliances', 13, ['fridge', 'freezer']),
  item('range', 'Range or cooktop', 'appliances', 15, ['stove', 'oven', 'cooktop', 'range']),
  item('dishwasher', 'Dishwasher', 'appliances', 10),
  item('microwave', 'Microwave', 'appliances', 9),
  item('range_hood', 'Range hood', 'appliances', 15, ['vent hood', 'hood']),
  item('disposal', 'Garbage disposal', 'appliances', 12, ['disposal'], false),
  item('washer', 'Washing machine', 'appliances', 11, ['washer', 'clothes washer']),
  item('dryer', 'Dryer', 'appliances', 13, ['clothes dryer']),
];

export const CATALOG_KEYS = CATALOG.map((i) => i.key) as [string, ...string[]];
export const CatalogKeySchema = z.enum(CATALOG_KEYS, 'Choose an item from the checklist');

/** The checklist item for a key, if there is one. */
export const catalogItem = (key: string | null) => CATALOG.find((i) => i.key === key);

/** Lowercase words only, for matching names. */
const words = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, ' ')
    .trim()} `;

/**
 * The checklist item a component is: its catalog key, or else the item whose name or alias
 * appears in the component's name (the longest one, so "Backup sump pump" isn't a sump pump).
 */
export function catalogKeyFor(component: { name: string; catalogKey: string | null }) {
  if (component.catalogKey) return component.catalogKey;
  const name = words(component.name);
  let best: { key: string; length: number } | null = null;
  for (const entry of CATALOG) {
    for (const alias of entry.aliases) {
      const needle = words(alias);
      if (name.includes(needle) && (!best || needle.length > best.length)) {
        best = { key: entry.key, length: needle.length };
      }
    }
  }
  return best?.key ?? null;
}

/** Every checklist item a component counts for: its own and any it also is. */
export const catalogKeysFor = (component: {
  name: string;
  catalogKey: string | null;
  alsoCatalogKeys?: readonly string[];
}) => {
  const own = catalogKeyFor(component);
  return [...new Set([...(own ? [own] : []), ...(component.alsoCatalogKeys ?? [])])];
};

export const CHECKLIST_STATUSES = ['have', 'missing', 'unanswered'] as const;
export type ChecklistStatus = (typeof CHECKLIST_STATUSES)[number];

export const ChecklistItemSchema = z.object({
  key: z.string(),
  name: z.string(),
  category: CategorySchema,
  lifeYears: z.number().int().nullable(),
  common: z.boolean(),
  /** Have it (one or more components), don't have it, or not answered yet. */
  status: z.enum(CHECKLIST_STATUSES),
  /** The home's components that are this item, with their rooms. */
  components: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      room: z.object({ id: z.number().int(), name: z.string() }).nullable(),
    }),
  ),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

/** GET /homes/:homeId/checklist */
export const ChecklistSchema = z.object({
  items: z.array(ChecklistItemSchema),
  answered: z.number().int(),
  total: z.number().int(),
});
export type Checklist = z.infer<typeof ChecklistSchema>;

/**
 * PUT /homes/:homeId/checklist/:key: "don't have it" (has false), or clear the answer (null).
 * Having an item means adding it as a component with its catalogKey.
 */
export const ChecklistAnswerInputSchema = z.object({ has: z.literal(false).nullable() });
export type ChecklistAnswerInput = z.infer<typeof ChecklistAnswerInputSchema>;

export const ChecklistParamsSchema = z.object({
  homeId: z.coerce.number().int().positive(),
  key: CatalogKeySchema,
});

/** Equipment worth a nameplate photo: model and serial numbers matter for parts and recalls. */
export const NAMEPLATE_EQUIPMENT: ReadonlySet<string> = new Set([
  'furnace',
  'central_ac',
  'heat_pump',
  'boiler',
  'humidifier',
  'dehumidifier',
  'air_purifier',
  'water_heater',
  'sump_pump',
  'backup_sump_pump',
  'ejector_pump',
  'water_softener',
  'water_filter',
  'well_pump',
  'electrical_panel',
  'generator',
  'radon_fan',
  'bath_exhaust_fans',
  'garage_door_opener',
  'refrigerator',
  'range',
  'dishwasher',
  'microwave',
  'range_hood',
  'disposal',
  'washer',
  'dryer',
]);
