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

/** A charge on top of rent in some months, or every month (parking, storage). */
export const LeaseChargeSchema = z.object({
  label: z.string(),
  amountCents: z.number().int(),
  /** Months it applies (1 = January); empty for every month. */
  months: z.array(z.number().int()),
});
export type LeaseCharge = z.infer<typeof LeaseChargeSchema>;

/** One term of a lease: the original lease or a renewal, with its own dates and rent. */
export const LeaseTermSchema = z.object({
  startsOn: z.iso.date(),
  /** Null for month-to-month. */
  endsOn: z.iso.date().nullable(),
  rentCents: z.number().int().nullable(),
  signedOn: z.iso.date().nullable(),
  /** What the broker charged for this term (a renewal fee, for a renewal). */
  brokerFeeCents: z.number().int().nullable(),
  /** The signed lease or renewal, from the home's documents. */
  document: z.object({ id: z.number().int(), name: z.string(), url: z.string() }).nullable(),
  charges: z.array(LeaseChargeSchema),
});
export type LeaseTerm = z.infer<typeof LeaseTermSchema>;

export const LeaseSchema = z.object({
  id: z.number().int(),
  /** When the first term started. */
  startsOn: z.iso.date(),
  /** When the last term ends (after any renewal); null for month-to-month. */
  endsOn: z.iso.date().nullable(),
  /** When the tenants moved out, if they have. */
  movedOutOn: z.iso.date().nullable(),
  /** The rent of the current term (or the last one, once it's over). */
  rentCents: z.number().int().nullable(),
  depositCents: z.number().int().nullable(),
  broker: Ref.nullable(),
  /** Broker fees for all terms together. */
  brokerFeeCents: z.number().int().nullable(),
  notes: z.string().nullable(),
  tenants: z.array(TenantSchema),
  /** The original lease and its renewals, in order. */
  terms: z.array(LeaseTermSchema),
  /** Upcoming before it starts, ended once the tenants moved out. */
  status: z.enum(LEASE_STATUSES),
  /** Rent and fees received (deposits are kept apart). */
  receivedCents: z.number().int(),
  /** Requests not yet done or declined. */
  openRequests: z.number().int(),
});
export type Lease = z.infer<typeof LeaseSchema>;

/** "6-10", "1,2,12" or "" (every month) to month numbers; anything else is NaN (invalid). */
export function parseMonths(text: string): number[] {
  return text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => {
      const range = /^(\d{1,2})\s*-\s*(\d{1,2})$/.exec(part);
      if (!range) return [Number(part)];
      const from = Number(range[1]);
      const to = Number(range[2]);
      return to >= from ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : [Number.NaN];
    });
}

const monthsField = z.preprocess(
  (value) => (typeof value === 'string' ? parseMonths(value) : (value ?? [])),
  z.array(z.number('Months are numbers 1–12, like 6-10').int().min(1).max(12)).max(12),
);

export const LeaseTermInputSchema = z
  .object({
    startsOn: requiredDate,
    endsOn: optionalDate,
    rentCents: optionalMoney,
    signedOn: optionalDate,
    brokerFeeCents: optionalMoney,
    /** The signed lease or renewal: one of the home's documents. */
    documentId: optionalId,
    charges: z
      .array(
        z.object({
          label: requiredText(80, 'Name the charge'),
          amountCents: requiredMoney,
          months: monthsField,
        }),
      )
      .max(10)
      .default([]),
  })
  .refine((t) => t.endsOn === null || t.endsOn > t.startsOn, {
    message: 'A term ends after it starts',
    path: ['endsOn'],
  });

export const LeaseInputSchema = z.object({
  /** The original lease first, then each renewal; they can't overlap. */
  terms: z
    .array(LeaseTermInputSchema)
    .min(1, 'Add the lease’s dates')
    .max(20)
    .refine(
      (terms) =>
        terms.every((term, i) => {
          const next = terms[i + 1];
          return !next || (term.endsOn !== null && term.endsOn < next.startsOn);
        }),
      'Terms go in order without overlapping, and only the last can be month-to-month',
    ),
  movedOutOn: optionalDate,
  depositCents: optionalMoney,
  /** The broker who placed the tenants: an existing vendor, or one matched by name. */
  brokerVendorId: optionalId,
  brokerName: optionalText(120),
  notes: optionalText(2000),
  tenants: z
    .array(
      z.object({
        /** An existing tenant to update (a rename keeps them); otherwise matched by name. */
        id: optionalId,
        name: requiredText(120, 'Enter the tenant’s name'),
        email: optionalText(200),
        phone: optionalText(40),
      }),
    )
    .min(1, 'Add at least one tenant')
    .max(10),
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

/** The last day of a month given as "YYYY-MM". */
const monthEnd = (month: string) => {
  const [year = 0, m = 1] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10);
};

/** The term in force in a month ("YYYY-MM"): the latest one that overlaps it. */
export function termFor<T extends Pick<LeaseTerm, 'startsOn' | 'endsOn'>>(
  terms: readonly T[],
  month: string,
): T | null {
  const first = `${month}-01`;
  const last = monthEnd(month);
  const overlapping = terms.filter(
    (t) => t.startsOn <= last && (t.endsOn === null || t.endsOn >= first),
  );
  return overlapping.at(-1) ?? null;
}

/**
 * What's due for a month ("YYYY-MM"): the term's rent plus its charges for that month. Null
 * before the lease, after the tenants moved out, or when the term has no rent recorded.
 */
export function rentDue(
  lease: Pick<Lease, 'terms' | 'movedOutOn'>,
  month: string,
): {
  rentCents: number;
  charges: { label: string; amountCents: number }[];
  totalCents: number;
} | null {
  if (lease.movedOutOn !== null && lease.movedOutOn <= `${month}-01`) return null;
  const term = termFor(lease.terms, month);
  if (!term || term.rentCents === null) return null;
  const monthNumber = Number(month.slice(5, 7));
  const charges = term.charges
    .filter((c) => c.months.length === 0 || c.months.includes(monthNumber))
    .map(({ label, amountCents }) => ({ label, amountCents }));
  return {
    rentCents: term.rentCents,
    charges,
    totalCents: term.rentCents + charges.reduce((sum, c) => sum + c.amountCents, 0),
  };
}

/** Each month ("YYYY-MM") from `from` through `to`. */
export function monthsBetween(from: string, to: string): string[] {
  const months: string[] = [];
  let [year = 0, month = 1] = from.split('-').map(Number);
  const end = to.slice(0, 7);
  for (let i = 0; i < 600; i++) {
    const current = `${year}-${String(month).padStart(2, '0')}`;
    if (current > end) break;
    months.push(current);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

/** One month of a lease: what was due and what was received for it. */
export const RentMonthSchema = z.object({
  /** "YYYY-MM". */
  month: z.string(),
  dueCents: z.number().int(),
  receivedCents: z.number().int(),
});
export type RentMonth = z.infer<typeof RentMonthSchema>;

/**
 * Due against received, month by month through `until` ("YYYY-MM"). Rent and other income count
 * toward the month they're for (forMonth), or the month received.
 */
export function rentSchedule(
  lease: Pick<Lease, 'terms' | 'movedOutOn' | 'startsOn'>,
  received: readonly Pick<RentPayment, 'kind' | 'receivedOn' | 'forMonth' | 'amountCents'>[],
  until: string,
): RentMonth[] {
  const paid = new Map<string, number>();
  for (const r of received) {
    if (r.kind !== 'rent' && r.kind !== 'other') continue;
    const month = (r.forMonth ?? r.receivedOn).slice(0, 7);
    paid.set(month, (paid.get(month) ?? 0) + r.amountCents);
  }
  return monthsBetween(lease.startsOn, until).flatMap((month) => {
    const due = rentDue(lease, month);
    return due ? [{ month, dueCents: due.totalCents, receivedCents: paid.get(month) ?? 0 }] : [];
  });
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
  /** Due against received for each month so far. */
  schedule: z.array(RentMonthSchema),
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
  /** Rent due for the year's months so far, from the leases' terms and charges. */
  rentDueCents: z.number().int(),
  /** Months whose rent came in short or not at all. */
  shortMonths: z.array(
    RentMonthSchema.extend({ leaseId: z.number().int(), tenantNames: z.array(z.string()) }),
  ),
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
