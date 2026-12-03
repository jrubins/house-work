import { z } from 'zod';
import { IdSchema, optionalText, optionalUrl, requiredText } from './common.ts';

/** What a file attached to a job is. */
export const ATTACHMENT_KINDS = [
  'invoice',
  'quote',
  'receipt',
  'photo',
  'warranty',
  'manual',
  'contract',
  'other',
] as const;
export const AttachmentKindSchema = z.enum(ATTACHMENT_KINDS, 'Choose what the file is');
export type AttachmentKind = z.infer<typeof AttachmentKindSchema>;

export const ATTACHMENT_KIND_LABELS: Record<AttachmentKind, string> = {
  invoice: 'Invoice',
  quote: 'Quote',
  receipt: 'Receipt',
  photo: 'Photo',
  warranty: 'Warranty',
  manual: 'Manual',
  contract: 'Contract',
  other: 'Other',
};

/** A file that belongs with a job, kept elsewhere (a Google Drive link) and listed here. */
export const AttachmentSchema = z.object({
  id: z.number().int(),
  kind: AttachmentKindSchema,
  name: z.string(),
  url: z.string(),
  note: z.string().nullable(),
});
export type Attachment = z.infer<typeof AttachmentSchema>;

/** One attachment: what it is, a name, its https link and an optional note. */
export const attachmentFields = {
  kind: AttachmentKindSchema.default('other'),
  name: requiredText(200, 'Name the file'),
  url: optionalUrl
    .refine((value) => value !== null, 'Paste the file’s link')
    .transform((value) => value ?? ''),
  note: optionalText(500),
};

export const AttachmentInputSchema = z.object(attachmentFields);
export type AttachmentInput = z.infer<typeof AttachmentInputSchema>;
export type AttachmentInputForm = z.input<typeof AttachmentInputSchema>;

/**
 * POST /homes/:homeId/projects/:id/attachments: one or more files. A link already attached
 * to the job is skipped.
 */
export const AddAttachmentsInputSchema = z.object({
  attachments: z.array(AttachmentInputSchema).min(1, 'Add at least one file').max(50),
});
export type AddAttachmentsInput = z.infer<typeof AddAttachmentsInputSchema>;

/** /homes/:homeId/projects/:projectId/attachments */
export const ProjectAttachmentsParamsSchema = z.object({ homeId: IdSchema, projectId: IdSchema });

/** /homes/:homeId/projects/:projectId/attachments/:id */
export const AttachmentParamsSchema = ProjectAttachmentsParamsSchema.extend({ id: IdSchema });
