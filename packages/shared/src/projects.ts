import { z } from 'zod';
import {
  CategorySchema,
  IdSchema,
  optionalId,
  optionalMoney,
  optionalText,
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
  warranty: z.string().nullable(),
  room: Ref.nullable(),
  vendor: Ref.nullable(),
  components: z.array(Ref.extend({ action: ComponentActionSchema })),
});
export type ProjectSummary = z.infer<typeof ProjectSummarySchema>;

export const LineItemSchema = z.object({
  id: z.number().int(),
  description: z.string(),
  quantity: z.string().nullable(),
  amountCents: z.number().int(),
});
export type LineItem = z.infer<typeof LineItemSchema>;

export const ProjectDetailSchema = ProjectSummarySchema.extend({
  notes: z.string().nullable(),
  lineItems: z.array(LineItemSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ProjectDetail = z.infer<typeof ProjectDetailSchema>;

export const ProjectComponentInputSchema = z.object({
  componentId: IdSchema,
  action: ComponentActionSchema,
});

export const LineItemInputSchema = z.object({
  description: requiredText(300, 'Describe the line item'),
  quantity: optionalText(40),
  /** Negative for a credit or discount. */
  amountCents: lineItemMoney,
});
export type LineItemInput = z.infer<typeof LineItemInputSchema>;
export type LineItemInputForm = z.input<typeof LineItemInputSchema>;

/** Create or replace a project (an update replaces its components and line items). */
export const ProjectInputSchema = z.object({
  title: requiredText(200, 'Say what was done'),
  category: CategorySchema,
  completedOn: requiredDate,
  roomId: optionalId,
  vendorId: optionalId,
  costCents: optionalMoney,
  invoiceNumber: optionalText(80),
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
