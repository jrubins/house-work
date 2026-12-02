import { z } from 'zod';
import { optionalText, requiredText } from './common.ts';

export const VendorSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  website: z.string().nullable(),
  notes: z.string().nullable(),
});
export type Vendor = z.infer<typeof VendorSchema>;

/** A vendor with how much they've been used, for the Vendors page. */
export const VendorSummarySchema = VendorSchema.extend({
  projectCount: z.number().int(),
  totalCents: z.number().int(),
  lastUsedOn: z.iso.date().nullable(),
});
export type VendorSummary = z.infer<typeof VendorSummarySchema>;

export const VendorInputSchema = z.object({
  name: requiredText(120, 'Enter the vendor’s name'),
  phone: optionalText(40),
  email: optionalText(200).refine(
    (value) => value === null || z.email().safeParse(value).success,
    'Enter a valid email address',
  ),
  website: optionalText(300),
  notes: optionalText(2000),
});
export type VendorInput = z.infer<typeof VendorInputSchema>;
export type VendorInputForm = z.input<typeof VendorInputSchema>;
