import { z } from 'zod';
import {
  CategorySchema,
  IdSchema,
  optionalId,
  optionalMoney,
  optionalText,
  optionalUrl,
  requiredDate,
  lineItemMoney,
  requiredText,
} from './common.ts';
import { ComponentActionSchema } from './components.ts';

const Ref = z.object({ id: z.number().int(), name: z.string() });

/** A project as the timeline shows it. */
export const ProjectSummarySchema = z.object({
  id: z.number().int(),
  title: z.string(),
  category: CategorySchema,
  completedOn: z.iso.date(),
  costCents: z.number().int().nullable(),
  invoiceNumber: z.string().nullable(),
  /** Where the invoice is kept (a Google Drive link, for now). */
  invoiceUrl: z.string().nullable(),
  /** The work came with no invoice. */
  noInvoice: z.boolean(),
  warranty: z.string().nullable(),
  room: Ref.nullable(),
  vendor: Ref.nullable(),
  components: z.array(Ref.extend({ action: ComponentActionSchema })),
});
export type ProjectSummary = z.infer<typeof ProjectSummarySchema>;

/** What a line on an invoice is. Discounts and credits lower the total. */
export const LINE_ITEM_KINDS = ['item', 'tax', 'fee', 'discount', 'credit'] as const;
export const LineItemKindSchema = z.enum(LINE_ITEM_KINDS, 'Choose what kind of line this is');
export type LineItemKind = z.infer<typeof LineItemKindSchema>;

export const LINE_ITEM_KIND_LABELS: Record<LineItemKind, string> = {
  item: 'Item',
  tax: 'Tax',
  fee: 'Fee',
  discount: 'Discount',
  credit: 'Credit',
};

/** Kinds that reduce the total: always stored as negative amounts. */
const REDUCING_KINDS = new Set<LineItemKind>(['discount', 'credit']);

export const LineItemSchema = z.object({
  id: z.number().int(),
  kind: LineItemKindSchema,
  description: z.string(),
  quantity: z.string().nullable(),
  amountCents: z.number().int(),
});
export type LineItem = z.infer<typeof LineItemSchema>;

export const ProjectDetailSchema = ProjectSummarySchema.extend({
  notes: z.string().nullable(),
  lineItems: z.array(LineItemSchema),
  /** Things that look wrong but were saved anyway, e.g. line items that don't add up. */
  warnings: z.array(z.string()),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ProjectDetail = z.infer<typeof ProjectDetailSchema>;

export const ProjectComponentInputSchema = z.object({
  componentId: IdSchema,
  action: ComponentActionSchema,
});

export const LineItemInputSchema = z
  .object({
    kind: LineItemKindSchema.default('item'),
    description: requiredText(300, 'Describe the line item'),
    quantity: optionalText(40),
    /** Negative for a credit or discount (a positive one is turned negative). */
    amountCents: lineItemMoney,
  })
  .transform((line) => ({
    ...line,
    amountCents: REDUCING_KINDS.has(line.kind) ? -Math.abs(line.amountCents) : line.amountCents,
  }));
export type LineItemInput = z.infer<typeof LineItemInputSchema>;
export type LineItemInputForm = z.input<typeof LineItemInputSchema>;

/** A project's invoice: a link to it, or a note that there isn't one. A link wins. */
const invoiceFields = {
  invoiceUrl: optionalUrl,
  noInvoice: z.boolean().default(false),
};

/** PUT /homes/:homeId/projects/:id/invoice: just the invoice link (or "no invoice"). */
export const ProjectInvoiceInputSchema = z
  .object(invoiceFields)
  .transform((value) => ({ ...value, noInvoice: value.invoiceUrl ? false : value.noInvoice }));
export type ProjectInvoiceInput = z.infer<typeof ProjectInvoiceInputSchema>;
export type ProjectInvoiceInputForm = z.input<typeof ProjectInvoiceInputSchema>;

/** Create or replace a project (an update replaces its components and line items). */
export const ProjectInputSchema = z.object({
  title: requiredText(200, 'Say what was done'),
  category: CategorySchema,
  completedOn: requiredDate,
  roomId: optionalId,
  vendorId: optionalId,
  costCents: optionalMoney,
  invoiceNumber: optionalText(80),
  ...invoiceFields,
  warranty: optionalText(200),
  notes: optionalText(5000),
  components: z
    .array(ProjectComponentInputSchema)
    .max(50)
    .default([])
    .refine(
      (items) => new Set(items.map((item) => item.componentId)).size === items.length,
      'List each component once',
    ),
  lineItems: z.array(LineItemInputSchema).max(100).default([]),
});
export type ProjectInput = z.infer<typeof ProjectInputSchema>;
export type ProjectInputForm = z.input<typeof ProjectInputSchema>;

/** GET /homes/:homeId/projects filters (all optional). */
export const ProjectListQuerySchema = z.object({
  category: CategorySchema.optional(),
  roomId: IdSchema.optional(),
  vendorId: IdSchema.optional(),
  componentId: IdSchema.optional(),
});
export type ProjectListQuery = z.infer<typeof ProjectListQuerySchema>;
export type ProjectListQueryForm = z.input<typeof ProjectListQuerySchema>;
