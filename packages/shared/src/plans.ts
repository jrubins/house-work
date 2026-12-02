import { z } from 'zod';
import {
  IdSchema,
  optionalDate,
  optionalId,
  optionalInt,
  optionalMoney,
  optionalText,
  requiredDate,
  requiredText,
} from './common.ts';
import { addMonths } from './maintenance.ts';
import { PaymentSchema } from './payments.ts';

/** What kind of plan: the same model covers memberships, contracts and home warranties. */
export const PLAN_KINDS = [
  'maintenance',
  'home_warranty',
  'pest_control',
  'lawn_care',
  'chimney',
  'monitoring',
  'water_treatment',
  'other',
] as const;
export const PlanKindSchema = z.enum(PLAN_KINDS, 'Choose what kind of plan it is');
export type PlanKind = z.infer<typeof PlanKindSchema>;

export const PLAN_KIND_LABELS: Record<PlanKind, string> = {
  maintenance: 'Maintenance membership',
  home_warranty: 'Home warranty',
  pest_control: 'Pest control',
  lawn_care: 'Lawn care',
  chimney: 'Chimney sweeping',
  monitoring: 'Alarm monitoring',
  water_treatment: 'Water treatment',
  other: 'Other',
};

export const PLAN_STATUSES = ['active', 'lapsed', 'cancelled'] as const;
export const PlanStatusSchema = z.enum(PLAN_STATUSES, 'Choose the plan’s status');
export type PlanStatus = z.infer<typeof PlanStatusSchema>;

export const PLAN_STATUS_LABELS: Record<PlanStatus, string> = {
  active: 'Active',
  lapsed: 'Lapsed',
  cancelled: 'Cancelled',
};

export const BILLING_FREQUENCIES = [
  'monthly',
  'quarterly',
  'yearly',
  'per_term',
  'one_time',
] as const;
export const BillingSchema = z.enum(BILLING_FREQUENCIES, 'Choose how often it’s billed');
export type Billing = z.infer<typeof BillingSchema>;

export const BILLING_LABELS: Record<Billing, string> = {
  monthly: 'a month',
  quarterly: 'a quarter',
  yearly: 'a year',
  per_term: 'a term',
  one_time: 'once',
};

const Ref = z.object({ id: z.number().int(), name: z.string() });

export const PlanSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  kind: PlanKindSchema,
  vendor: Ref.nullable(),
  startedOn: z.iso.date(),
  /** Length of one term; null for an open-ended plan. */
  termMonths: z.number().int().nullable(),
  autoRenew: z.boolean(),
  status: PlanStatusSchema,
  /** When a lapsed or cancelled plan stopped. */
  endedOn: z.iso.date().nullable(),
  priceCents: z.number().int().nullable(),
  billing: BillingSchema.nullable(),
  /** Visits included each term (e.g. 2 tune-ups a year). */
  includedVisits: z.number().int().nullable(),
  /** What a visit is ("tune-up"). */
  visitLabel: z.string().nullable(),
  /** Member discount on the vendor's work. */
  discountPercent: z.number().int().nullable(),
  /** Labor warranty on the vendor's work during the plan, in months. */
  laborWarrantyMonths: z.number().int().nullable(),
  priorityService: z.boolean(),
  waivedTripFee: z.boolean(),
  notes: z.string().nullable(),
  /** The components it covers. */
  components: z.array(Ref),
  /** The current term: its first day, and the day it renews or ends (null if open-ended). */
  termStartsOn: z.iso.date().nullable(),
  renewsOn: z.iso.date().nullable(),
  /** Included visits used this term. */
  visitsUsed: z.number().int(),
  /** Payments recorded for the plan itself (kept apart from jobs' costs). */
  paidCents: z.number().int(),
});
export type Plan = z.infer<typeof PlanSchema>;

export const PlanDetailSchema = PlanSchema.extend({
  /** Jobs done under the plan, newest first. */
  projects: z.array(
    z.object({
      id: z.number().int(),
      title: z.string(),
      completedOn: z.iso.date(),
      costCents: z.number().int().nullable(),
      planVisit: z.boolean(),
    }),
  ),
  /** The plan's own payments (membership fees), oldest first. */
  payments: z.array(PaymentSchema),
});
export type PlanDetail = z.infer<typeof PlanDetailSchema>;

const optionalBilling = z
  .preprocess(
    (value) => (value === '' || value === undefined ? null : value),
    BillingSchema.nullable(),
  )
  .default(null);

/** POST/PUT /homes/:homeId/plans. The vendor may be given by name (matched or created). */
export const PlanInputSchema = z.object({
  name: requiredText(120, 'Name the plan'),
  kind: PlanKindSchema,
  vendorId: optionalId,
  vendorName: optionalText(120),
  startedOn: requiredDate,
  termMonths: optionalInt(1, 120),
  autoRenew: z.boolean().default(true),
  status: PlanStatusSchema.default('active'),
  endedOn: optionalDate,
  priceCents: optionalMoney,
  billing: optionalBilling,
  includedVisits: optionalInt(1, 52),
  visitLabel: optionalText(60),
  discountPercent: optionalInt(1, 100),
  laborWarrantyMonths: optionalInt(1, 240),
  priorityService: z.boolean().default(false),
  waivedTripFee: z.boolean().default(false),
  notes: optionalText(2000),
  componentIds: z.array(IdSchema).max(50).default([]),
});
export type PlanInput = z.infer<typeof PlanInputSchema>;
export type PlanInputForm = z.input<typeof PlanInputSchema>;

type PlanDates = Pick<Plan, 'startedOn' | 'termMonths' | 'autoRenew' | 'status' | 'endedOn'>;

/** The last day before the plan stops covering anything (exclusive), or null if it hasn't. */
export function planEndsOn(plan: PlanDates): string | null {
  const firstTermEnd =
    plan.termMonths !== null && !plan.autoRenew ? addMonths(plan.startedOn, plan.termMonths) : null;
  const ends = [plan.endedOn, firstTermEnd].filter((d): d is string => d !== null).sort();
  return ends[0] ?? null;
}

/** Whether the plan covered a given day (work done that day counts as under the plan). */
export function planCovers(plan: PlanDates, date: string): boolean {
  if (date < plan.startedOn) return false;
  const ends = planEndsOn(plan);
  return ends === null || date < ends;
}

/** The term containing a day: its first day and the day it renews or ends. */
export function planTerm(
  plan: PlanDates,
  date: string,
): { startsOn: string; renewsOn: string | null } {
  if (plan.termMonths === null) return { startsOn: plan.startedOn, renewsOn: null };
  let k = 0;
  while (addMonths(plan.startedOn, (k + 1) * plan.termMonths) <= date) k += 1;
  return {
    startsOn: addMonths(plan.startedOn, k * plan.termMonths),
    renewsOn: addMonths(plan.startedOn, (k + 1) * plan.termMonths),
  };
}
