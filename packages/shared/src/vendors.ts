import { z } from 'zod';
import { optionalId, optionalText, requiredText } from './common.ts';

export const VendorContactSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  role: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  notes: z.string().nullable(),
});
export type VendorContact = z.infer<typeof VendorContactSchema>;

const optionalEmail = optionalText(200).refine(
  (value) => value === null || z.email().safeParse(value).success,
  'Enter a valid email address',
);

export const VendorContactInputSchema = z.object({
  /** An existing contact to update (kept when only details change); otherwise matched by name. */
  id: optionalId,
  name: requiredText(120, 'Enter the contact’s name'),
  role: optionalText(120),
  phone: optionalText(40),
  email: optionalEmail,
  notes: optionalText(500),
});
export type VendorContactInput = z.infer<typeof VendorContactInputSchema>;

export const VendorSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  website: z.string().nullable(),
  notes: z.string().nullable(),
  /** People at the vendor (sales rep, technician, office). */
  contacts: z.array(VendorContactSchema),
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
  email: optionalEmail,
  website: optionalText(300),
  notes: optionalText(2000),
  /** Replaces the vendor's contacts. */
  contacts: z.array(VendorContactInputSchema).max(30).default([]),
});
export type VendorInput = z.infer<typeof VendorInputSchema>;
export type VendorInputForm = z.input<typeof VendorInputSchema>;
