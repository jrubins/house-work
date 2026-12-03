import { z } from 'zod';
import { optionalDate, optionalId, optionalText, optionalUrl, requiredText } from './common.ts';

/** Paperwork about the home itself (job files are attachments on the job). */
export const DOCUMENT_KINDS = [
  'insurance',
  'lease',
  'deed',
  'permit',
  'inspection',
  'tax',
  'hoa',
  'utility',
  'other',
] as const;
export const DocumentKindSchema = z.enum(DOCUMENT_KINDS, 'Choose what the document is');
export type DocumentKind = z.infer<typeof DocumentKindSchema>;

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  insurance: 'Insurance',
  lease: 'Lease',
  deed: 'Deed or title',
  permit: 'Permit',
  inspection: 'Inspection',
  tax: 'Property tax',
  hoa: 'HOA',
  utility: 'Utility',
  other: 'Other',
};

export const HomeDocumentSchema = z.object({
  id: z.number().int(),
  kind: DocumentKindSchema,
  name: z.string(),
  url: z.string(),
  /** When it stops being valid (an insurance policy's end). */
  expiresOn: z.iso.date().nullable(),
  note: z.string().nullable(),
  /** The lease it belongs to (a signed lease, a move-in checklist). */
  leaseId: z.number().int().nullable(),
});
export type HomeDocument = z.infer<typeof HomeDocumentSchema>;

export const HomeDocumentInputSchema = z.object({
  kind: DocumentKindSchema.default('other'),
  name: requiredText(200, 'Name the document'),
  url: optionalUrl
    .refine((value) => value !== null, 'Paste the document’s link')
    .transform((value) => value ?? ''),
  expiresOn: optionalDate,
  note: optionalText(500),
  leaseId: optionalId,
});
export type HomeDocumentInput = z.infer<typeof HomeDocumentInputSchema>;
export type HomeDocumentInputForm = z.input<typeof HomeDocumentInputSchema>;

/** POST /homes/:homeId/documents: one or more. A link already listed is skipped. */
export const AddDocumentsInputSchema = z.object({
  documents: z.array(HomeDocumentInputSchema).min(1, 'Add at least one document').max(50),
});
export type AddDocumentsInput = z.infer<typeof AddDocumentsInputSchema>;
