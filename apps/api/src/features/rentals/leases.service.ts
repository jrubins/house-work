import type { Db } from '@app/db';
import {
  HomeUseSchema,
  PaymentMethodSchema,
  RentKindSchema,
  RequestKindSchema,
  RequestStatusSchema,
  leaseStatus,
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
};

const toLease = (row: LeaseRow, on: string = today()): Lease => ({
  id: row.id,
  startsOn: row.startsOn,
  endsOn: row.endsOn,
  movedOutOn: row.movedOutOn,
  rentCents: row.rentCents,
  depositCents: row.depositCents,
  broker: row.broker,
  brokerFeeCents: row.brokerFeeCents,
  notes: row.notes,
  tenants: row.tenants,
  status: leaseStatus(row, on),
  receivedCents: row.rent
    .filter((r) => r.kind !== 'deposit')
    .reduce((sum, r) => sum + r.amountCents, 0),
  openRequests: row.requests.filter((r) => r.status === 'new' || r.status === 'scheduled').length,
});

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
      .include('requests', (requests) => requests.select('status'));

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

  const fields = (input: LeaseInput) => ({
    startsOn: input.startsOn,
    endsOn: input.endsOn,
    movedOutOn: input.movedOutOn,
    rentCents: input.rentCents,
    depositCents: input.depositCents,
    brokerFeeCents: input.brokerFeeCents,
    notes: input.notes,
  });

  type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

  async function brokerId(tx: Tx, homeId: number, input: LeaseInput): Promise<number | null> {
    if (input.brokerVendorId !== null) {
      const vendor = await tx.orm.public.Vendor.where({ homeId, id: input.brokerVendorId }).first();
      if (!vendor) throw invalidReference(`Vendor ${input.brokerVendorId} not found in this home`);
      return input.brokerVendorId;
    }
    return input.brokerName ? findOrCreateVendor(tx, homeId, input.brokerName) : null;
  }

  async function writeTenants(tx: Tx, leaseId: number, input: LeaseInput) {
    await tx.orm.public.LeaseTenant.where({ leaseId }).deleteAll();
    for (const [position, tenant] of input.tenants.entries()) {
      await tx.orm.public.LeaseTenant.create({ leaseId, position, ...tenant });
    }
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
      return {
        ...toLease(row),
        received: received.map(toRentPayment),
        payments: payments.map(toPayment),
        requests: requests.map(toRequest),
      };
    },

    async create(userId: string, homeId: number, input: LeaseInput): Promise<LeaseDetail> {
      await requireAccess(userId, homeId, 'edit');
      const id = await db.transaction(async (tx) => {
        const brokerVendorId = await brokerId(tx, homeId, input);
        const row = await tx.orm.public.Lease.create({ homeId, brokerVendorId, ...fields(input) });
        await writeTenants(tx, row.id, input);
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
      await db.transaction(async (tx) => {
        const brokerVendorId = await brokerId(tx, homeId, input);
        const row = await tx.orm.public.Lease.where({ homeId, id }).update({
          brokerVendorId,
          ...fields(input),
        });
        if (!row) throw notFound(`Lease ${id} not found`);
        await writeTenants(tx, id, input);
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
