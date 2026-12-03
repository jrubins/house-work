import { z } from 'zod';
import { IdSchema, optionalId, optionalText, requiredDate, requiredMoney } from './common.ts';

/** How a payment was made: common services by name; transfer is a bank (ACH) transfer or wire. */
export const PAYMENT_METHODS = [
  'card',
  'check',
  'cash',
  'zelle',
  'venmo',
  'paypal',
  'apple_pay',
  'transfer',
  'financing',
  'other',
] as const;
export const PaymentMethodSchema = z.enum(PAYMENT_METHODS, 'Choose how it was paid');
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  card: 'Card',
  check: 'Check',
  cash: 'Cash',
  zelle: 'Zelle',
  venmo: 'Venmo',
  paypal: 'PayPal',
  apple_pay: 'Apple Pay',
  transfer: 'Bank transfer',
  financing: 'Financing',
  other: 'Other',
};

/** Rental expense categories, following the lines of the IRS Schedule E. */
export const EXPENSE_CATEGORIES = [
  'advertising',
  'travel',
  'cleaning_maintenance',
  'commissions',
  'insurance',
  'legal_professional',
  'management',
  'mortgage_interest',
  'other_interest',
  'repairs',
  'supplies',
  'taxes',
  'utilities',
  'other',
] as const;
export const ExpenseCategorySchema = z.enum(EXPENSE_CATEGORIES, 'Choose an expense category');
export type ExpenseCategory = z.infer<typeof ExpenseCategorySchema>;

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  advertising: 'Advertising',
  travel: 'Auto and travel',
  cleaning_maintenance: 'Cleaning and maintenance',
  commissions: 'Commissions (broker fees)',
  insurance: 'Insurance',
  legal_professional: 'Legal and professional fees',
  management: 'Management fees',
  mortgage_interest: 'Mortgage interest',
  other_interest: 'Other interest',
  repairs: 'Repairs',
  supplies: 'Supplies',
  taxes: 'Taxes',
  utilities: 'Utilities',
  other: 'Other',
};

const Ref = z.object({ id: z.number().int(), name: z.string() });

/** Money paid out: one installment, check or card charge. */
export const PaymentSchema = z.object({
  id: z.number().int(),
  paidOn: z.iso.date(),
  amountCents: z.number().int(),
  method: PaymentMethodSchema,
  /** Which card ("Amex …1001"), a check number, or the service when method is other. */
  methodDetail: z.string().nullable(),
  /** Which account paid ("Joint checking …7586"). */
  account: z.string().nullable(),
  /** A confirmation or transaction number. */
  reference: z.string().nullable(),
  note: z.string().nullable(),
  /** The job it paid for; null until it's matched to one. */
  project: z.object({ id: z.number().int(), title: z.string() }).nullable(),
  /** A service plan's fee rather than a job. */
  servicePlan: Ref.nullable(),
  /** The lease it was for (e.g. a deposit returned). */
  leaseId: z.number().int().nullable(),
  /** For a rental's taxes, when it isn't a job: insurance, commissions, utilities… */
  expenseCategory: ExpenseCategorySchema.nullable(),
  vendor: Ref.nullable(),
});
export type Payment = z.infer<typeof PaymentSchema>;

/** The details of one payment, as on a receipt or bank statement line. */
export const paymentFields = {
  paidOn: requiredDate,
  amountCents: requiredMoney.refine((value) => value > 0, 'Enter the amount paid'),
  method: PaymentMethodSchema,
  methodDetail: optionalText(60),
  account: optionalText(80),
  reference: optionalText(120),
  note: optionalText(1000),
};

/** PUT /homes/:homeId/payments/:id. Setting projectId matches it to a job. */
export const PaymentInputSchema = z.object({
  ...paymentFields,
  projectId: optionalId,
  /** A membership or contract fee: kept apart from jobs' costs. */
  servicePlanId: optionalId,
  leaseId: optionalId,
  expenseCategory: z
    .preprocess(
      (value) => (value === '' || value === undefined ? null : value),
      ExpenseCategorySchema.nullable(),
    )
    .default(null),
  vendorId: optionalId,
});
export type PaymentInput = z.infer<typeof PaymentInputSchema>;
export type PaymentInputForm = z.input<typeof PaymentInputSchema>;

/**
 * POST /homes/:homeId/payments: one or many (e.g. lines from a bank export). The vendor may be
 * given by name, matched like log_project's (or created). A payment for a project takes the
 * project's vendor. One that matches an existing payment (same date and amount, and the same
 * reference if both have one) is skipped as a duplicate unless allowDuplicate is set.
 */
export const AddPaymentsInputSchema = z.object({
  payments: z
    .array(PaymentInputSchema.extend({ vendorName: optionalText(120) }))
    .min(1, 'Add at least one payment')
    .max(200),
  allowDuplicate: z.boolean().default(false),
});
export type AddPaymentsInput = z.infer<typeof AddPaymentsInputSchema>;

export const AddPaymentsResultSchema = z.object({
  added: z.array(PaymentSchema),
  /** Payments skipped as already recorded: their position in the input, and the match. */
  duplicates: z.array(z.object({ index: z.number().int(), existing: PaymentSchema })),
});
export type AddPaymentsResult = z.infer<typeof AddPaymentsResultSchema>;

/** GET /homes/:homeId/payments filters (all optional). */
export const PaymentListQuerySchema = z.object({
  projectId: IdSchema.optional(),
  vendorId: IdSchema.optional(),
  servicePlanId: IdSchema.optional(),
  /** Only payments matched to neither a project nor a service plan. */
  unmatched: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .or(z.boolean())
    .optional(),
});
export type PaymentListQuery = z.infer<typeof PaymentListQuerySchema>;

/**
 * What a project's payments add up to: the total, the method if they share one, and the
 * date the total was reached (null while there's a balance or the total isn't known).
 */
export function paymentTotals(
  payments: readonly Pick<Payment, 'id' | 'paidOn' | 'amountCents' | 'method'>[],
  costCents: number | null,
): { paidCents: number; method: PaymentMethod | null; paidOffOn: string | null } {
  const ordered = payments.toSorted((a, b) => a.paidOn.localeCompare(b.paidOn) || a.id - b.id);
  let paidCents = 0;
  let paidOffOn: string | null = null;
  for (const payment of ordered) {
    paidCents += payment.amountCents;
    if (paidOffOn === null && costCents !== null && paidCents >= costCents) {
      paidOffOn = payment.paidOn;
    }
  }
  const methods = new Set(payments.map((p) => p.method));
  const [only] = methods;
  return { paidCents, method: methods.size === 1 && only ? only : null, paidOffOn };
}
