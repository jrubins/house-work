import { z } from 'zod';

// Building blocks shared by the feature schemas. Form fields arrive as strings (an empty
// field is ''), API clients send JSON values; each helper accepts both and produces one
// normalized value, so the web form and the API validate with the very same schema.

/** Required text: trimmed, not empty. */
export const requiredText = (max: number, message = 'Required') =>
  z.string().trim().min(1, message).max(max, `At most ${max} characters`);

/** Optional text: trimmed; empty, missing or null all become null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `At most ${max} characters`)
    .nullish()
    .transform((value) => (value ? value : null));

/** Optional https link (e.g. a Google Drive file or folder); empty becomes null. */
export const optionalUrl = optionalText(1000).refine(
  (value) => value === null || z.url({ protocol: /^https$/ }).safeParse(value).success,
  'Paste a full link starting with https://',
);

const emptyToNull = (value: unknown) => (value === '' || value === undefined ? null : value);

/** Optional calendar date (YYYY-MM-DD); empty becomes null. */
export const optionalDate = z.preprocess(
  emptyToNull,
  z.iso.date('Use a date like 2024-05-31').nullable(),
);

/** Required calendar date (YYYY-MM-DD). */
export const requiredDate = z.iso.date('Use a date like 2024-05-31');

/** Optional whole number in a range; accepts numbers or numeric strings, empty becomes null. */
export const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (value) => {
      const v = emptyToNull(value);
      return typeof v === 'string' ? Number(v.trim()) : v;
    },
    z
      .number('Enter a number')
      .int('Enter a whole number')
      .min(min, `At least ${min}`)
      .max(max, `At most ${max}`)
      .nullable(),
  );

/** Optional reference to another row by ID (a form select gives '' for "none"). */
export const optionalId = optionalInt(1, 2_147_483_647);

/**
 * Parses an amount of money to whole cents: "1,234.50", "$85", "85.5". A credit is negative:
 * "-600.00", "-$600" or "(600.00)", as invoices print it. Returns NaN for text that isn't an
 * amount.
 */
export function parseMoneyToCents(value: string): number {
  let cleaned = value.trim().replace(/[$,\s]/g, '');
  let sign = 1;
  const parenthesised = /^\((.*)\)$/.exec(cleaned);
  if (parenthesised) {
    cleaned = parenthesised[1] ?? '';
    sign = -1;
  } else if (cleaned.startsWith('-')) {
    cleaned = cleaned.slice(1);
    sign = -1;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return Number.NaN;
  const [whole = '0', fraction = ''] = cleaned.split('.');
  // `|| 0` keeps "-0" from becoming negative zero.
  return sign * (Number(whole) * 100 + Number(fraction.padEnd(2, '0'))) || 0;
}

const MAX_CENTS = 100_000_000_00; // $100 million

const cents = z
  .number('Enter an amount like 1,250.00')
  .int('Enter an amount like 1,250.00')
  .min(0, 'Amount can’t be negative')
  .max(MAX_CENTS, 'Amount is too large');

/** An amount of money in cents. Strings are read as dollars ("1,250.00"); numbers as cents. */
export const requiredMoney = z.preprocess(
  (value) => (typeof value === 'string' ? parseMoneyToCents(value) : value),
  cents,
);

/**
 * An invoice line's amount in cents: like requiredMoney, but a credit or discount may be
 * negative ("-600.00" or "(600.00)").
 */
export const lineItemMoney = z.preprocess(
  (value) => (typeof value === 'string' ? parseMoneyToCents(value) : value),
  z
    .number('Enter an amount like 1,250.00 (or -250.00 for a credit)')
    .int('Enter an amount like 1,250.00 (or -250.00 for a credit)')
    .min(-MAX_CENTS, 'Amount is too large')
    .max(MAX_CENTS, 'Amount is too large'),
);

/** Like requiredMoney, but empty becomes null. */
export const optionalMoney = z.preprocess((value) => {
  const v = emptyToNull(value);
  return typeof v === 'string' ? parseMoneyToCents(v) : v;
}, cents.nullable());

/** Formats cents for a form field: 123450 → "1,234.50". */
export function centsToMoneyInput(value: number | null): string {
  if (value === null) return '';
  return (value / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const IdSchema = z.coerce.number().int().positive();

/** Route params for anything inside a home. */
export const HomeParamsSchema = z.object({ homeId: IdSchema });
export type HomeParams = z.infer<typeof HomeParamsSchema>;

/** Route params for one row inside a home. */
export const HomeItemParamsSchema = z.object({ homeId: IdSchema, id: IdSchema });
export type HomeItemParams = z.infer<typeof HomeItemParamsSchema>;

/** Kinds of work. Rooms say where; categories say what kind. */
export const CATEGORIES = [
  'plumbing',
  'hvac',
  'electrical',
  'roof_exterior',
  'finishes',
  'appliances',
  'other',
] as const;
export const CategorySchema = z.enum(CATEGORIES, 'Choose a category');
export type Category = z.infer<typeof CategorySchema>;

export const CATEGORY_LABELS: Record<Category, string> = {
  plumbing: 'Plumbing',
  hvac: 'Heating & cooling',
  electrical: 'Electrical',
  roof_exterior: 'Roof & exterior',
  finishes: 'Finishes',
  appliances: 'Appliances',
  other: 'Other',
};
