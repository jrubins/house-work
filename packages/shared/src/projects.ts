import { z } from 'zod';
import {
  CategorySchema,
  IdSchema,
  optionalDate,
  optionalId,
  optionalInt,
  optionalMoney,
  optionalText,
  optionalUrl,
  requiredDate,
  lineItemMoney,
  requiredText,
} from './common.ts';
import { AttachmentSchema, attachmentFields } from './attachments.ts';
import { ComponentActionSchema } from './components.ts';
import { PaymentMethodSchema, PaymentSchema, paymentFields } from './payments.ts';
import { HomeUseSchema, TaxTreatmentSchema } from './rentals.ts';

const Ref = z.object({ id: z.number().int(), name: z.string() });

/** Kinds of warranty: a job often has several (2-year labor, 10-year parts). */
export const WARRANTY_KINDS = ['parts', 'labor', 'workmanship', 'manufacturer', 'other'] as const;
export const WarrantyKindSchema = z.enum(WARRANTY_KINDS, 'Choose what the warranty covers');
export type WarrantyKind = z.infer<typeof WarrantyKindSchema>;

export const WARRANTY_KIND_LABELS: Record<WarrantyKind, string> = {
  parts: 'Parts',
  labor: 'Labor',
  workmanship: 'Workmanship',
  manufacturer: 'Manufacturer',
  other: 'Other',
};

export const WarrantySchema = z.object({
  id: z.number().int(),
  kind: WarrantyKindSchema,
  /** Null for a lifetime warranty. */
  expiresOn: z.iso.date().nullable(),
  lifetime: z.boolean(),
  note: z.string().nullable(),
  /** The component it covers, if it covers one in particular. */
  component: Ref.nullable(),
});
export type Warranty = z.infer<typeof WarrantySchema>;

/** A project as the timeline shows it. */
export const ProjectSummarySchema = z.object({
  id: z.number().int(),
  title: z.string(),
  category: CategorySchema,
  completedOn: z.iso.date(),
  /** completedOn is a best guess. */
  dateApproximate: z.boolean(),
  /** The date on the invoice, when it differs from when the work was done. */
  invoiceDate: z.iso.date().nullable(),
  costCents: z.number().int().nullable(),
  /** The total is a best recollection, not from an invoice. */
  costEstimated: z.boolean(),
  /** What's been paid: the payments' total when any are recorded, else the amount given. */
  amountPaidCents: z.number().int().nullable(),
  /** How it was paid: the payments' method when they share one, else the method given. */
  paymentMethod: PaymentMethodSchema.nullable(),
  /** How many payments are recorded for it. */
  paymentCount: z.number().int(),
  /** When the recorded payments reached the total; null while there's a balance. */
  paidOffOn: z.iso.date().nullable(),
  invoiceNumber: z.string().nullable(),
  /** Where the invoice is kept (a Google Drive link, for now). */
  invoiceUrl: z.string().nullable(),
  /** The work came with no invoice. */
  noInvoice: z.boolean(),
  /** An invoice is on file: the invoice link, or an attachment that's an invoice. */
  hasInvoice: z.boolean(),
  /** How many files are attached. */
  attachmentCount: z.number().int(),
  warranty: z.string().nullable(),
  room: Ref.nullable(),
  vendor: Ref.nullable(),
  components: z.array(Ref.extend({ action: ComponentActionSchema })),
  /** The service plan it was done under: the plan's vendor, while the plan was active. */
  servicePlan: Ref.nullable(),
  /** It used one of the plan's included visits. */
  planVisit: z.boolean(),
  /** How the home was used when the work was done (null outside the recorded periods). */
  homeUse: HomeUseSchema.nullable(),
  /** For a rental: repair (expensed) or improvement (capitalized). */
  taxTreatment: TaxTreatmentSchema.nullable(),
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
  warranties: z.array(WarrantySchema),
  /** Oldest first. */
  payments: z.array(PaymentSchema),
  /** Files that belong with the job (invoices, quotes, photos…), in the order added. */
  attachments: z.array(AttachmentSchema),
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

const warrantyFields = {
  kind: WarrantyKindSchema,
  expiresOn: optionalDate,
  lifetime: z.boolean().default(false),
  note: optionalText(200),
  componentId: optionalId,
};

/** A warranty needs an end date unless it's for life (then it has none). */
function warrantyRules<T extends { lifetime: boolean; expiresOn: string | null }>(
  schema: z.ZodType<T>,
) {
  return schema
    .refine((w) => w.lifetime || w.expiresOn !== null, {
      message: 'Give the end date, or tick Lifetime',
      path: ['expiresOn'],
    })
    .transform((w) => ({ ...w, expiresOn: w.lifetime ? null : w.expiresOn }));
}

export const WarrantyInputSchema = warrantyRules(z.object(warrantyFields));
export type WarrantyInput = z.infer<typeof WarrantyInputSchema>;
export type WarrantyInputForm = z.input<typeof WarrantyInputSchema>;

/** A form select gives '' for "not given". */
const optionalPaymentMethod = z
  .preprocess(
    (value) => (value === '' || value === undefined ? null : value),
    PaymentMethodSchema.nullable(),
  )
  .default(null);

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
  dateApproximate: z.boolean().default(false),
  invoiceDate: optionalDate,
  roomId: optionalId,
  vendorId: optionalId,
  costCents: optionalMoney,
  costEstimated: z.boolean().default(false),
  amountPaidCents: optionalMoney,
  paymentMethod: optionalPaymentMethod,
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
  warranties: z.array(WarrantyInputSchema).max(20).default([]),
  /**
   * The service plan it was done under. Left empty, it's found from the vendor: an active
   * plan of the project's vendor on the day of the work.
   */
  servicePlanId: optionalId,
  /** It used one of the plan's included visits (a tune-up). */
  planVisit: z.boolean().default(false),
  /** For a rental: repair (expensed) or improvement (capitalized). */
  taxTreatment: z
    .preprocess(
      (value) => (value === '' || value === undefined ? null : value),
      TaxTreatmentSchema.nullable(),
    )
    .default(null),
});
export type ProjectInput = z.infer<typeof ProjectInputSchema>;
export type ProjectInputForm = z.input<typeof ProjectInputSchema>;

/** GET /homes/:homeId/projects filters (all optional). */
/**
 * Logging work in one call: like ProjectInputSchema, but the room, the vendor and new
 * components may be given by name. Each name is matched to an existing record (ignoring case,
 * punctuation and words like "LLC") or created, all in the same transaction as the project.
 */
export const LogProjectInputSchema = ProjectInputSchema.extend({
  roomName: optionalText(80),
  vendorName: optionalText(120),
  /** Components to match by name or create, with what was done to each. */
  newComponents: z
    .array(
      z.object({
        name: requiredText(120, 'Name the component'),
        category: CategorySchema.optional(),
        action: ComponentActionSchema,
        location: optionalText(120),
        make: optionalText(120),
        model: optionalText(120),
        serialNumber: optionalText(120),
        expectedLifeYears: optionalInt(1, 150),
      }),
    )
    .max(50)
    .default([]),
  /** Warranties may name the component they cover (matched like newComponents). */
  warranties: z
    .array(warrantyRules(z.object({ ...warrantyFields, componentName: optionalText(120) })))
    .max(20)
    .default([]),
  /** Files that belong with the job: invoices, quotes, receipts, photos (Drive links). */
  attachments: z.array(z.object(attachmentFields)).max(50).default([]),
  /** Payments made for the job (installments, deposits), each with its own date. */
  payments: z.array(z.object(paymentFields)).max(50).default([]),
  /** Log it even if the same vendor's invoice number is already logged. */
  allowDuplicate: z.boolean().default(false),
});
export type LogProjectInput = z.infer<typeof LogProjectInputSchema>;

export const ProjectListQuerySchema = z.object({
  category: CategorySchema.optional(),
  roomId: IdSchema.optional(),
  vendorId: IdSchema.optional(),
  componentId: IdSchema.optional(),
  /** Matches the invoice number ignoring case, spaces and a leading "#". */
  invoiceNumber: z.string().trim().min(1).max(80).optional(),
});
export type ProjectListQuery = z.infer<typeof ProjectListQuerySchema>;
export type ProjectListQueryForm = z.input<typeof ProjectListQuerySchema>;
