import type { Db } from '@app/db';
import {
  HomeUseSchema,
  PaymentMethodSchema,
  RentKindSchema,
  RequestKindSchema,
  RequestStatusSchema,
  leaseStatus,
  rentSchedule,
  termFor,
  type LeaseTerm,
  type RentMonth,
  type AddRentPaymentsInput,
  type HomePeriod,
  type HomePeriodsInput,
  type Lease,
  type LeaseDetail,
  type LeaseInput,
  type RentPayment,
  type TenantRequest,
} from '@app/shared';
import { invalidReference, notFound } from '../../lib/http-error.ts';
import { keepFrom } from '../../lib/names.ts';
import type { RequireAccess } from '../homes/access.ts';
import { toPayment } from '../payments/payments.service.ts';
import { findOrCreateVendor } from '../vendors/find-or-create.ts';

/** Today's date (YYYY-MM-DD, UTC). */
export const today = () => new Date().toISOString().slice(0, 10);

type RentRow = {
  id: number;
  leaseId: number;
  kind: string;
  receivedOn: string;
  amountCents: number;
  forMonth: string | null;
  method: string | null;
  reference: string | null;
  note: string | null;
};

export const toRentPayment = (row: RentRow): RentPayment => ({
  id: row.id,
  leaseId: row.leaseId,
  kind: RentKindSchema.parse(row.kind),
  receivedOn: row.receivedOn,
  amountCents: row.amountCents,
  forMonth: row.forMonth,
  method: row.method === null ? null : PaymentMethodSchema.parse(row.method),
  reference: row.reference,
  note: row.note,
});

type RequestRow = {
  id: number;
  requestedOn: string;
  kind: string;
  title: string;
  details: string | null;
  status: string;
  resolution: string | null;
  resolvedOn: string | null;
  lease: { id: number; startsOn: string; tenants: { name: string }[] } | null;
  project: { id: number; title: string; costCents: number | null } | null;
};

export const toRequest = (row: RequestRow): TenantRequest => ({
  id: row.id,
  lease: row.lease
    ? {
        id: row.lease.id,
        startsOn: row.lease.startsOn,
        tenantNames: row.lease.tenants.map((t) => t.name),
      }
    : null,
  requestedOn: row.requestedOn,
  kind: RequestKindSchema.parse(row.kind),
  title: row.title,
  details: row.details,
  status: RequestStatusSchema.parse(row.status),
  resolution: row.resolution,
  resolvedOn: row.resolvedOn,
  project: row.project,
});

type LeaseRow = {
  id: number;
  startsOn: string;
  endsOn: string | null;
  movedOutOn: string | null;
  rentCents: number | null;
  depositCents: number | null;
  brokerFeeCents: number | null;
  notes: string | null;
  broker: { id: number; name: string } | null;
  tenants: { id: number; name: string; email: string | null; phone: string | null }[];
  rent: { kind: string; amountCents: number }[];
  requests: { status: string }[];
  terms: TermRow[];
};

type TermRow = {
  startsOn: string;
  endsOn: string | null;
  rentCents: number | null;
  signedOn: string | null;
  brokerFeeCents: number | null;
  document: { id: number; name: string; url: string } | null;
  charges: { label: string; amountCents: number; months: string | null }[];
};

/** "6,7,8" to [6, 7, 8]; null (every month) to []. */
const monthsOf = (months: string | null) => (months ? months.split(',').map(Number) : []);

/**
 * A lease's terms. One saved before terms existed has none stored, and reads as a single term
 * from its own dates, rent and broker fee.
 */
export function termsOf(
  row: Omit<LeaseRow, 'rent' | 'requests' | 'tenants' | 'broker'>,
): LeaseTerm[] {
  if (row.terms.length === 0) {
    return [
      {
        startsOn: row.startsOn,
        endsOn: row.endsOn,
        rentCents: row.rentCents,
        signedOn: null,
        brokerFeeCents: row.brokerFeeCents,
        document: null,
        charges: [],
      },
    ];
  }
  return row.terms.map((term) => ({
    ...term,
    charges: term.charges.map((c) => ({ ...c, months: monthsOf(c.months) })),
  }));
}

const toLease = (row: LeaseRow, on: string = today()): Lease => {
  const terms = termsOf(row);
  const current = termFor(terms, on.slice(0, 7)) ?? terms.at(-1);
  const fees = terms.flatMap((t) => (t.brokerFeeCents === null ? [] : [t.brokerFeeCents]));
  return {
    id: row.id,
    startsOn: terms[0]?.startsOn ?? row.startsOn,
    endsOn: terms.at(-1)?.endsOn ?? null,
    movedOutOn: row.movedOutOn,
    rentCents: current?.rentCents ?? null,
    depositCents: row.depositCents,
    broker: row.broker,
    brokerFeeCents: fees.length > 0 ? fees.reduce((sum, fee) => sum + fee, 0) : null,
    notes: row.notes,
    tenants: row.tenants,
    terms,
    status: leaseStatus(row, on),
    receivedCents: row.rent
      .filter((r) => r.kind !== 'deposit')
      .reduce((sum, r) => sum + r.amountCents, 0),
    openRequests: row.requests.filter((r) => r.status === 'new' || r.status === 'scheduled').length,
  };
};

/**
 * A rental's history: when the home was lived in or rented out, and each set of tenants'
 * lease with the rent received from them.
 */
export function createLeasesService(db: Db, requireAccess: RequireAccess) {
  const leasesOf = (homeId: number) =>
    db.orm.public.Lease.where({ homeId })
      .include('broker', (broker) => broker.select('id', 'name'))
      .include('tenants', (tenants) =>
        tenants
          .select('id', 'name', 'email', 'phone')
          .orderBy([(t) => t.position.asc(), (t) => t.id.asc()]),
      )
      .include('rent', (rent) => rent.select('kind', 'amountCents'))
      .include('requests', (requests) => requests.select('status'))
      .include('terms', (terms) =>
        terms
          .select('startsOn', 'endsOn', 'rentCents', 'signedOn', 'brokerFeeCents')
          .include('document', (document) => document.select('id', 'name', 'url'))
          .include('charges', (charges) =>
            charges
              .select('label', 'amountCents', 'months')
              .orderBy([(c) => c.position.asc(), (c) => c.id.asc()]),
          )
          .orderBy([(t) => t.position.asc(), (t) => t.id.asc()]),
      );

  const requestsOf = (homeId: number) =>
    db.orm.public.TenantRequest.where({ homeId })
      .include('lease', (lease) =>
        lease
          .select('id', 'startsOn')
          .include('tenants', (tenants) =>
            tenants.select('name').orderBy([(t) => t.position.asc(), (t) => t.id.asc()]),
          ),
      )
      .include('project', (project) => project.select('id', 'title', 'costCents'));

  async function checkLease(homeId: number, leaseId: number): Promise<void> {
    const lease = await db.orm.public.Lease.where({ homeId, id: leaseId }).first();
    if (!lease) throw notFound(`Lease ${leaseId} not found`);
  }

  /** The lease's own dates and rent mirror its terms (first start, last end, latest rent). */
  const fields = (input: LeaseInput) => {
    const first = input.terms[0];
    const last = input.terms.at(-1);
    return {
      startsOn: first?.startsOn ?? '',
      endsOn: last?.endsOn ?? null,
      movedOutOn: input.movedOutOn,
      rentCents: last?.rentCents ?? null,
      depositCents: input.depositCents,
      brokerFeeCents: first?.brokerFeeCents ?? null,
      notes: input.notes,
    };
  };

  async function checkDocuments(homeId: number, input: LeaseInput) {
    const ids = input.terms.flatMap((t) => (t.documentId === null ? [] : [t.documentId]));
    if (ids.length === 0) return;
    const found = await db.orm.public.HomeDocument.where({ homeId })
      .where((d) => d.id.in(ids))
      .select('id')
      .all();
    const missing = ids.filter((id) => !found.some((d) => d.id === id));
    if (missing.length > 0) {
      throw invalidReference(`Document ${missing.join(', ')} not found in this home`);
    }
  }

  type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

  async function brokerId(tx: Tx, homeId: number, input: LeaseInput): Promise<number | null> {
    if (input.brokerVendorId !== null) {
      const vendor = await tx.orm.public.Vendor.where({ homeId, id: input.brokerVendorId }).first();
      if (!vendor) throw invalidReference(`Vendor ${input.brokerVendorId} not found in this home`);
      return input.brokerVendorId;
    }
    return input.brokerName ? findOrCreateVendor(tx, homeId, input.brokerName) : null;
  }

  async function writeTerms(tx: Tx, leaseId: number, input: LeaseInput) {
    await tx.orm.public.LeaseTerm.where({ leaseId }).deleteAll();
    for (const [position, { charges, ...term }] of input.terms.entries()) {
      const row = await tx.orm.public.LeaseTerm.create({ leaseId, position, ...term });
      for (const [index, charge] of charges.entries()) {
        await tx.orm.public.LeaseCharge.create({
          termId: row.id,
          position: index,
          label: charge.label,
          amountCents: charge.amountCents,
          months: charge.months.length > 0 ? charge.months.join(',') : null,
        });
      }
    }
  }

  /**
   * Saves the tenant list in place, so tenants keep their ids: one given by id (a rename) or
   * with the same name is updated, new names are added, and those left out are removed.
   */
  async function writeTenants(tx: Tx, leaseId: number, input: LeaseInput) {
    const existing = await tx.orm.public.LeaseTenant.where({ leaseId }).all();
    const kept = new Set<number>();
    for (const [position, { id, ...tenant }] of input.tenants.entries()) {
      const match = keepFrom(existing, kept, id, tenant.name);
      if (match) {
        kept.add(match.id);
        await tx.orm.public.LeaseTenant.where({ id: match.id }).update({ position, ...tenant });
      } else {
        await tx.orm.public.LeaseTenant.create({ leaseId, position, ...tenant });
      }
    }
    const gone = existing.filter((t) => !kept.has(t.id)).map((t) => t.id);
    if (gone.length > 0) await tx.orm.public.LeaseTenant.where((t) => t.id.in(gone)).deleteAll();
  }

  const service = {
    async periods(userId: string, homeId: number): Promise<HomePeriod[]> {
      await requireAccess(userId, homeId, 'view');
      const rows = await db.orm.public.HomePeriod.where({ homeId })
        .orderBy([(p) => p.startedOn.asc(), (p) => p.id.asc()])
        .all();
      return rows.map((p) => ({
        id: p.id,
        use: HomeUseSchema.parse(p.use),
        startedOn: p.startedOn,
        endedOn: p.endedOn,
      }));
    },

    /** Replaces the home's periods with the history given. */
    async setPeriods(
      userId: string,
      homeId: number,
      input: HomePeriodsInput,
    ): Promise<HomePeriod[]> {
      await requireAccess(userId, homeId, 'edit');
      await db.transaction(async (tx) => {
        await tx.orm.public.HomePeriod.where({ homeId }).deleteAll();
        for (const period of input.periods) {
          await tx.orm.public.HomePeriod.create({ homeId, ...period });
        }
      });
      return service.periods(userId, homeId);
    },

    /** Newest first. */
    async list(userId: string, homeId: number): Promise<Lease[]> {
      await requireAccess(userId, homeId, 'view');
      const rows = await leasesOf(homeId)
        .orderBy([(l) => l.startsOn.desc(), (l) => l.id.desc()])
        .all();
      return rows.map((row) => toLease(row));
    },

    async get(userId: string, homeId: number, id: number): Promise<LeaseDetail> {
      await requireAccess(userId, homeId, 'view');
      const row = await leasesOf(homeId).where({ id }).first();
      if (!row) throw notFound(`Lease ${id} not found`);
      const received = await db.orm.public.RentPayment.where({ homeId, leaseId: id })
        .orderBy([(r) => r.receivedOn.asc(), (r) => r.id.asc()])
        .all();
      const payments = await db.orm.public.Payment.where({ homeId, leaseId: id })
        .include('project', (project) => project.select('id', 'title'))
        .include('servicePlan', (plan) => plan.select('id', 'name'))
        .include('vendor', (vendor) => vendor.select('id', 'name'))
        .orderBy([(p) => p.paidOn.asc(), (p) => p.id.asc()])
        .all();
      const requests = await requestsOf(homeId)
        .where({ leaseId: id })
        .orderBy([(r) => r.requestedOn.desc(), (r) => r.id.desc()])
        .all();
      const lease = toLease(row);
      const until = (
        row.movedOutOn !== null && row.movedOutOn < today() ? row.movedOutOn : today()
      ).slice(0, 7);
      return {
        ...lease,
        schedule: rentSchedule(lease, received.map(toRentPayment), until),
        received: received.map(toRentPayment),
        payments: payments.map(toPayment),
        requests: requests.map(toRequest),
      };
    },

    /**
     * Each lease with what was due and received month by month through `until` ("YYYY-MM"),
     * or through the move-out for tenants who left.
     */
    async schedules(
      userId: string,
      homeId: number,
      until: string,
    ): Promise<{ lease: Lease; schedule: RentMonth[]; hasRent: boolean }[]> {
      const leases = await service.list(userId, homeId);
      const received = (await db.orm.public.RentPayment.where({ homeId }).all()).map(toRentPayment);
      return leases.map((lease) => {
        const own = received.filter((r) => r.leaseId === lease.id);
        const end =
          lease.movedOutOn !== null && lease.movedOutOn.slice(0, 7) < until
            ? lease.movedOutOn.slice(0, 7)
            : until;
        return {
          lease,
          schedule: rentSchedule(lease, own, end),
          hasRent: own.some((r) => r.kind === 'rent'),
        };
      });
    },

    async create(userId: string, homeId: number, input: LeaseInput): Promise<LeaseDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkDocuments(homeId, input);
      const id = await db.transaction(async (tx) => {
        const brokerVendorId = await brokerId(tx, homeId, input);
        const row = await tx.orm.public.Lease.create({ homeId, brokerVendorId, ...fields(input) });
        await writeTenants(tx, row.id, input);
        await writeTerms(tx, row.id, input);
        return row.id;
      });
      return service.get(userId, homeId, id);
    },

    async update(
      userId: string,
      homeId: number,
      id: number,
      input: LeaseInput,
    ): Promise<LeaseDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkDocuments(homeId, input);
      await db.transaction(async (tx) => {
        const brokerVendorId = await brokerId(tx, homeId, input);
        const row = await tx.orm.public.Lease.where({ homeId, id }).update({
          brokerVendorId,
          ...fields(input),
        });
        if (!row) throw notFound(`Lease ${id} not found`);
        await writeTenants(tx, id, input);
        await writeTerms(tx, id, input);
      });
      return service.get(userId, homeId, id);
    },

    /** Deletes the lease and the rent recorded for it; its requests stay, unlinked. */
    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.Lease.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Lease ${id} not found`);
    },

    /** Records money received; one matching a payment already recorded is skipped. */
    async addRent(
      userId: string,
      homeId: number,
      leaseId: number,
      input: AddRentPaymentsInput,
    ): Promise<LeaseDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkLease(homeId, leaseId);
      const existing = await db.orm.public.RentPayment.where({ homeId, leaseId }).all();
      await db.transaction(async (tx) => {
        for (const payment of input.payments) {
          const duplicate = existing.some(
            (r) =>
              r.kind === payment.kind &&
              r.receivedOn === payment.receivedOn &&
              r.amountCents === payment.amountCents,
          );
          if (duplicate) continue;
          existing.push(await tx.orm.public.RentPayment.create({ homeId, leaseId, ...payment }));
        }
      });
      return service.get(userId, homeId, leaseId);
    },

    async removeRent(userId: string, homeId: number, leaseId: number, id: number) {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.RentPayment.where({ homeId, leaseId, id }).delete();
      if (!deleted) throw notFound(`Rent payment ${id} not found`);
    },
  };
  return service;
}

export type LeasesService = ReturnType<typeof createLeasesService>;
