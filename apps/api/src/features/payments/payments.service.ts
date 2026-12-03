import type { Db } from '@app/db';
import {
  ExpenseCategorySchema,
  PaymentMethodSchema,
  type AddPaymentsInput,
  type AddPaymentsResult,
  type Payment,
  type PaymentInput,
  type PaymentListQuery,
} from '@app/shared';
import { invalidReference, notFound } from '../../lib/http-error.ts';
import { normalizeInvoiceNumber } from '../../lib/names.ts';
import type { RequireAccess } from '../homes/access.ts';
import { findOrCreateVendor } from '../vendors/find-or-create.ts';

type PaymentRow = {
  id: number;
  paidOn: string;
  amountCents: number;
  method: string;
  methodDetail: string | null;
  account: string | null;
  reference: string | null;
  note: string | null;
  project: { id: number; title: string } | null;
  servicePlan: { id: number; name: string } | null;
  leaseId: number | null;
  expenseCategory: string | null;
  vendor: { id: number; name: string } | null;
};

export const toPayment = (row: PaymentRow): Payment => ({
  id: row.id,
  paidOn: row.paidOn,
  amountCents: row.amountCents,
  method: PaymentMethodSchema.parse(row.method),
  methodDetail: row.methodDetail,
  account: row.account,
  reference: row.reference,
  note: row.note,
  project: row.project,
  servicePlan: row.servicePlan,
  leaseId: row.leaseId,
  expenseCategory:
    row.expenseCategory === null ? null : ExpenseCategorySchema.parse(row.expenseCategory),
  vendor: row.vendor,
});

/** Same date and amount, and the same reference if both have one. */
const sameAs = (
  a: { paidOn: string; amountCents: number; reference: string | null },
  b: { paidOn: string; amountCents: number; reference: string | null },
) =>
  a.paidOn === b.paidOn &&
  a.amountCents === b.amountCents &&
  (a.reference === null ||
    b.reference === null ||
    normalizeInvoiceNumber(a.reference) === normalizeInvoiceNumber(b.reference));

/**
 * Payments: money paid out, one installment at a time. Each belongs to a project, or waits
 * under its vendor until it's matched to one.
 */
export function createPaymentsService(db: Db, requireAccess: RequireAccess) {
  const paymentsOf = (homeId: number) =>
    db.orm.public.Payment.where({ homeId })
      .include('project', (project) => project.select('id', 'title'))
      .include('servicePlan', (plan) => plan.select('id', 'name'))
      .include('vendor', (vendor) => vendor.select('id', 'name'));

  /** The vendor a payment is filed under: the one given, else its project's. */
  async function resolve(
    homeId: number,
    input: Pick<PaymentInput, 'projectId' | 'vendorId' | 'servicePlanId' | 'leaseId'>,
  ): Promise<{
    projectId: number | null;
    servicePlanId: number | null;
    leaseId: number | null;
    vendorId: number | null;
  }> {
    let vendorId = input.vendorId;
    if (vendorId !== null) {
      const vendor = await db.orm.public.Vendor.where({ homeId, id: vendorId }).first();
      if (!vendor) throw invalidReference(`Vendor ${vendorId} not found in this home`);
    }
    if (input.projectId !== null) {
      const project = await db.orm.public.Project.where({ homeId, id: input.projectId }).first();
      if (!project) throw invalidReference(`Project ${input.projectId} not found in this home`);
      vendorId ??= project.vendorId;
    }
    if (input.servicePlanId !== null) {
      const plan = await db.orm.public.ServicePlan.where({
        homeId,
        id: input.servicePlanId,
      }).first();
      if (!plan) throw invalidReference(`Plan ${input.servicePlanId} not found in this home`);
      vendorId ??= plan.vendorId;
    }
    if (input.leaseId !== null) {
      const lease = await db.orm.public.Lease.where({ homeId, id: input.leaseId }).first();
      if (!lease) throw invalidReference(`Lease ${input.leaseId} not found in this home`);
    }
    return {
      projectId: input.projectId,
      servicePlanId: input.servicePlanId,
      leaseId: input.leaseId,
      vendorId,
    };
  }

  const fields = (input: PaymentInput) => ({
    paidOn: input.paidOn,
    amountCents: input.amountCents,
    method: input.method,
    methodDetail: input.methodDetail,
    account: input.account,
    reference: input.reference,
    note: input.note,
    expenseCategory: input.expenseCategory,
  });

  const service = {
    /** Oldest first. */
    async list(userId: string, homeId: number, query: PaymentListQuery = {}): Promise<Payment[]> {
      await requireAccess(userId, homeId, 'view');
      let payments = paymentsOf(homeId);
      if (query.projectId) payments = payments.where({ projectId: query.projectId });
      if (query.vendorId) payments = payments.where({ vendorId: query.vendorId });
      if (query.servicePlanId) payments = payments.where({ servicePlanId: query.servicePlanId });
      if (query.unmatched) {
        payments = payments
          .where((p) => p.projectId.isNull())
          .where((p) => p.servicePlanId.isNull())
          .where((p) => p.leaseId.isNull())
          .where((p) => p.expenseCategory.isNull());
      }
      const rows = await payments
        .orderBy([(p) => p.paidOn.asc(), (p) => p.id.asc()])
        .limit(5000)
        .all();
      return rows.map(toPayment);
    },

    async get(userId: string, homeId: number, id: number): Promise<Payment> {
      await requireAccess(userId, homeId, 'view');
      const row = await paymentsOf(homeId).where({ id }).first();
      if (!row) throw notFound(`Payment ${id} not found`);
      return toPayment(row);
    },

    /**
     * Records payments in one transaction, skipping any already recorded (same date, amount
     * and reference) unless allowDuplicate is set.
     */
    async add(userId: string, homeId: number, input: AddPaymentsInput): Promise<AddPaymentsResult> {
      await requireAccess(userId, homeId, 'edit');
      const resolved: ({ payment: AddPaymentsInput['payments'][number] } & Awaited<
        ReturnType<typeof resolve>
      >)[] = [];
      for (const payment of input.payments) {
        resolved.push({ payment, ...(await resolve(homeId, payment)) });
      }
      const existing = input.allowDuplicate ? [] : await service.list(userId, homeId);
      const duplicates: AddPaymentsResult['duplicates'] = [];
      const ids = await db.transaction(async (tx) => {
        const created: number[] = [];
        for (const [
          index,
          { payment, projectId, servicePlanId, leaseId, vendorId },
        ] of resolved.entries()) {
          const match = existing.find((other) => sameAs(other, payment));
          if (match) {
            duplicates.push({ index, existing: match });
            continue;
          }
          const vendor =
            vendorId ??
            (payment.vendorName ? await findOrCreateVendor(tx, homeId, payment.vendorName) : null);
          const row = await tx.orm.public.Payment.create({
            homeId,
            projectId,
            servicePlanId,
            leaseId,
            vendorId: vendor,
            ...fields(payment),
          });
          created.push(row.id);
        }
        return created;
      });
      const added = ids.length
        ? (
            await paymentsOf(homeId)
              .where((p) => p.id.in(ids))
              .orderBy([(p) => p.paidOn.asc(), (p) => p.id.asc()])
              .all()
          ).map(toPayment)
        : [];
      return { added, duplicates };
    },

    /** Replaces a payment's details; setting projectId matches it to a job. */
    async update(
      userId: string,
      homeId: number,
      id: number,
      input: PaymentInput,
    ): Promise<Payment> {
      await requireAccess(userId, homeId, 'edit');
      const refs = await resolve(homeId, input);
      const row = await db.orm.public.Payment.where({ homeId, id }).update({
        ...fields(input),
        ...refs,
      });
      if (!row) throw notFound(`Payment ${id} not found`);
      return service.get(userId, homeId, id);
    },

    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.Payment.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Payment ${id} not found`);
    },
  };
  return service;
}

export type PaymentsService = ReturnType<typeof createPaymentsService>;
