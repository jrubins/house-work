import { z } from 'zod';
import {
  IdSchema,
  optionalDate,
  optionalId,
  optionalMoney,
  optionalText,
  requiredDate,
  requiredMoney,
  requiredText,
} from './common.ts';
import { ExpenseCategorySchema, PaymentMethodSchema, PaymentSchema } from './payments.ts';

const Ref = z.object({ id: z.number().int(), name: z.string() });

// --- How the home was used -------------------------------------------------------------------

export const HOME_USES = ['residence', 'rental'] as const;
export const HomeUseSchema = z.enum(HOME_USES, 'Choose how the home was used');
export type HomeUse = z.infer<typeof HomeUseSchema>;

export const HOME_USE_LABELS: Record<HomeUse, string> = {
  residence: 'Lived there',
  rental: 'Rented out',
};

export const HomePeriodSchema = z.object({
  id: z.number().int(),
  use: HomeUseSchema,
  startedOn: z.iso.date(),
  /** Null for the current period. */
  endedOn: z.iso.date().nullable(),
});
export type HomePeriod = z.infer<typeof HomePeriodSchema>;

const periodFields = z
  .object({ use: HomeUseSchema, startedOn: requiredDate, endedOn: optionalDate })
  .refine((p) => p.endedOn === null || p.endedOn > p.startedOn, {
    message: 'A period ends after it starts',
    path: ['endedOn'],
  });

/** PUT /homes/:homeId/periods: the whole history, replacing what was there. */
export const HomePeriodsInputSchema = z.object({
  periods: z
    .array(periodFields)
    .max(50)
    .refine((periods) => {
      const sorted = periods.toSorted((a, b) => a.startedOn.localeCompare(b.startedOn));
      return sorted.every((p, i) => {
        const next = sorted[i + 1];
        return !next || (p.endedOn !== null && p.endedOn <= next.startedOn);
      });
    }, 'Periods can’t overlap, and only the last one can be open-ended'),
});
export type HomePeriodsInput = z.infer<typeof HomePeriodsInputSchema>;
export type HomePeriodsInputForm = z.input<typeof HomePeriodsInputSchema>;

/** How the home was used on a day, or null outside the recorded periods. */
export function homeUseOn(
  periods: readonly Pick<HomePeriod, 'use' | 'startedOn' | 'endedOn'>[],
  date: string,
): HomeUse | null {
  const period = periods.find(
    (p) => p.startedOn <= date && (p.endedOn === null || date < p.endedOn),
  );
  return period?.use ?? null;
}

// --- Leases ----------------------------------------------------------------------------------

export const TenantSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
});
export type Tenant = z.infer<typeof TenantSchema>;

export const LEASE_STATUSES = ['upcoming', 'current', 'ended'] as const;
export type LeaseStatus = (typeof LEASE_STATUSES)[number];

export const LeaseSchema = z.object({
  id: z.number().int(),
  startsOn: z.iso.date(),
  /** The current end of the lease (after any renewal); null for month-to-month. */
  endsOn: z.iso.date().nullable(),
  /** When the tenants moved out, if they have. */
  movedOutOn: z.iso.date().nullable(),
  rentCents: z.number().int().nullable(),
  depositCents: z.number().int().nullable(),
  broker: Ref.nullable(),
  brokerFeeCents: z.number().int().nullable(),
  notes: z.string().nullable(),
  tenants: z.array(TenantSchema),
  /** Upcoming before it starts, ended once the tenants moved out. */
  status: z.enum(LEASE_STATUSES),
  /** Rent and fees received (deposits are kept apart). */
  receivedCents: z.number().int(),
  /** Requests not yet done or declined. */
  openRequests: z.number().int(),
});
export type Lease = z.infer<typeof LeaseSchema>;

export const LeaseInputSchema = z
  .object({
    startsOn: requiredDate,
    endsOn: optionalDate,
    movedOutOn: optionalDate,
    rentCents: optionalMoney,
    depositCents: optionalMoney,
    /** The broker who placed the tenants: an existing vendor, or one matched by name. */
    brokerVendorId: optionalId,
    brokerName: optionalText(120),
    brokerFeeCents: optionalMoney,
    notes: optionalText(2000),
    tenants: z
      .array(
        z.object({
          name: requiredText(120, 'Enter the tenant’s name'),
          email: optionalText(200),
          phone: optionalText(40),
        }),
      )
      .min(1, 'Add at least one tenant')
      .max(10),
  })
  .refine((l) => l.endsOn === null || l.endsOn > l.startsOn, {
    message: 'The lease ends after it starts',
    path: ['endsOn'],
  });
export type LeaseInput = z.infer<typeof LeaseInputSchema>;
export type LeaseInputForm = z.input<typeof LeaseInputSchema>;

/** A lease's status on a day. */
export function leaseStatus(
  lease: Pick<Lease, 'startsOn' | 'movedOutOn'>,
  today: string,
): LeaseStatus {
  if (today < lease.startsOn) return 'upcoming';
  if (lease.movedOutOn !== null && lease.movedOutOn <= today) return 'ended';
  return 'current';
}

// --- Money received ----------------------------------------------------------------------------

export const RENT_KINDS = ['rent', 'deposit', 'late_fee', 'other'] as const;
export const RentKindSchema = z.enum(RENT_KINDS, 'Choose what it was for');
export type RentKind = z.infer<typeof RentKindSchema>;

export const RENT_KIND_LABELS: Record<RentKind, string> = {
  rent: 'Rent',
  deposit: 'Security deposit',
  late_fee: 'Late fee',
  other: 'Other',
};

export const RentPaymentSchema = z.object({
  id: z.number().int(),
  leaseId: z.number().int(),
  kind: RentKindSchema,
  receivedOn: z.iso.date(),
  amountCents: z.number().int(),
  /** The month the rent is for (its first day). */
  forMonth: z.iso.date().nullable(),
  method: PaymentMethodSchema.nullable(),
  reference: z.string().nullable(),
  note: z.string().nullable(),
});
export type RentPayment = z.infer<typeof RentPaymentSchema>;

const optionalMethod = z
  .preprocess(
    (value) => (value === '' || value === undefined ? null : value),
    PaymentMethodSchema.nullable(),
  )
  .default(null);

export const RentPaymentInputSchema = z.object({
  kind: RentKindSchema.default('rent'),
  receivedOn: requiredDate,
  amountCents: requiredMoney.refine((value) => value > 0, 'Enter the amount received'),
  forMonth: optionalDate,
  method: optionalMethod,
  reference: optionalText(120),
  note: optionalText(500),
});
export type RentPaymentInput = z.infer<typeof RentPaymentInputSchema>;
export type RentPaymentInputForm = z.input<typeof RentPaymentInputSchema>;

/**
 * POST /homes/:homeId/leases/:id/rent: one or many (e.g. a year of rent from a bank export).
 * One matching a payment already recorded (same kind, date and amount) is skipped.
 */
export const AddRentPaymentsInputSchema = z.object({
  payments: z.array(RentPaymentInputSchema).min(1, 'Add at least one payment').max(200),
});
export type AddRentPaymentsInput = z.infer<typeof AddRentPaymentsInputSchema>;

// --- Tenant requests --------------------------------------------------------------------------

export const REQUEST_KINDS = ['repair', 'upgrade'] as const;
export const RequestKindSchema = z.enum(REQUEST_KINDS, 'Choose repair or upgrade');
export type RequestKind = z.infer<typeof RequestKindSchema>;

export const REQUEST_STATUSES = ['new', 'scheduled', 'done', 'declined'] as const;
export const RequestStatusSchema = z.enum(REQUEST_STATUSES, 'Choose the request’s status');
export type RequestStatus = z.infer<typeof RequestStatusSchema>;

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'New',
  scheduled: 'Scheduled',
  done: 'Done',
  declined: 'Declined',
};

export const TenantRequestSchema = z.object({
  id: z.number().int(),
  /** The lease it came under: its start date and its tenants' names. */
  lease: z
    .object({ id: z.number().int(), startsOn: z.iso.date(), tenantNames: z.array(z.string()) })
    .nullable(),
  requestedOn: z.iso.date(),
  kind: RequestKindSchema,
  title: z.string(),
  details: z.string().nullable(),
  status: RequestStatusSchema,
  /** Why it was declined, or how it was resolved. */
  resolution: z.string().nullable(),
  resolvedOn: z.iso.date().nullable(),
  /** The job that dealt with it, with its cost. */
  project: z
    .object({ id: z.number().int(), title: z.string(), costCents: z.number().int().nullable() })
    .nullable(),
});
export type TenantRequest = z.infer<typeof TenantRequestSchema>;

export const TenantRequestInputSchema = z.object({
  leaseId: optionalId,
  requestedOn: requiredDate,
  kind: RequestKindSchema.default('repair'),
  title: requiredText(200, 'Say what was asked for'),
  details: optionalText(2000),
  status: RequestStatusSchema.default('new'),
  resolution: optionalText(1000),
  resolvedOn: optionalDate,
  projectId: optionalId,
});
export type TenantRequestInput = z.infer<typeof TenantRequestInputSchema>;
export type TenantRequestInputForm = z.input<typeof TenantRequestInputSchema>;

export const LeaseDetailSchema = LeaseSchema.extend({
  /** Rent, deposits and fees received, oldest first. */
  received: z.array(RentPaymentSchema),
  /** Money paid out for the lease (e.g. a deposit returned), oldest first. */
  payments: z.array(PaymentSchema),
  requests: z.array(TenantRequestSchema),
});
export type LeaseDetail = z.infer<typeof LeaseDetailSchema>;

// --- Taxes ------------------------------------------------------------------------------------

/** For a rental: a repair is an expense of its year; an improvement is capitalized. */
export const TAX_TREATMENTS = ['repair', 'improvement'] as const;
export const TaxTreatmentSchema = z.enum(TAX_TREATMENTS, 'Choose repair or improvement');
export type TaxTreatment = z.infer<typeof TaxTreatmentSchema>;

export const TAX_TREATMENT_LABELS: Record<TaxTreatment, string> = {
  repair: 'Repair (expensed)',
  improvement: 'Improvement (capitalized)',
};

const JobRef = z.object({
  id: z.number().int(),
  title: z.string(),
  completedOn: z.iso.date(),
  costCents: z.number().int().nullable(),
});

/** GET /homes/:homeId/rental-summary?year=: a rental year's income and expenses. */
export const RentalYearSummarySchema = z.object({
  year: z.number().int(),
  /** Days of the year the home was rented out. */
  rentalDays: z.number().int(),
  /** Rent, late fees and other income received (deposits aren't income). */
  incomeCents: z.number().int(),
  incomeByKind: z.array(z.object({ kind: RentKindSchema, cents: z.number().int() })),
  /** Security deposits received this year (held, not income). */
  depositsCents: z.number().int(),
  /** Expenses by category: repair jobs, categorized payments, broker fees. */
  expenses: z.array(z.object({ category: ExpenseCategorySchema, cents: z.number().int() })),
  expensesCents: z.number().int(),
  /** Improvements made while rented: capitalized, not expensed. */
  improvements: z.array(JobRef),
  /** Jobs done while rented that aren't yet marked repair or improvement. */
  unclassified: z.array(JobRef),
});
export type RentalYearSummary = z.infer<typeof RentalYearSummarySchema>;

export const RentalSummaryQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2200),
});

/** /homes/:homeId/leases/:id/rent/:rentId */
export const LeaseRentParamsSchema = z.object({
  homeId: IdSchema,
  id: IdSchema,
  rentId: IdSchema,
});

/** GET /homes/:homeId/requests?open=true: only requests not yet done or declined. */
export const RequestListQuerySchema = z.object({
  open: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

/** PUT /homes/:homeId/projects/:id/tax-treatment: mark a rental's job repair or improvement. */
export const TaxTreatmentInputSchema = z.object({
  taxTreatment: z.preprocess(
    (value) => (value === '' || value === undefined ? null : value),
    TaxTreatmentSchema.nullable(),
  ),
});
export type TaxTreatmentInput = z.infer<typeof TaxTreatmentInputSchema>;
