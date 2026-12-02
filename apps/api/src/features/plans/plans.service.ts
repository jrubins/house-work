import type { Db } from '@app/db';
import {
  BillingSchema,
  PlanKindSchema,
  PlanStatusSchema,
  planEndsOn,
  planTerm,
  type Plan,
  type PlanDetail,
  type PlanInput,
} from '@app/shared';
import { invalidReference, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';
import { toPayment } from '../payments/payments.service.ts';
import { findOrCreateVendor } from '../vendors/find-or-create.ts';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

type PlanRow = {
  id: number;
  name: string;
  kind: string;
  startedOn: string;
  termMonths: number | null;
  autoRenew: boolean;
  status: string;
  endedOn: string | null;
  priceCents: number | null;
  billing: string | null;
  includedVisits: number | null;
  visitLabel: string | null;
  discountPercent: number | null;
  laborWarrantyMonths: number | null;
  priorityService: boolean;
  waivedTripFee: boolean;
  notes: string | null;
  vendor: { id: number; name: string } | null;
  components: { component: { id: number; name: string } | null }[];
  projects: { completedOn: string; planVisit: boolean }[];
  payments: { amountCents: number }[];
};

/** Today's date (YYYY-MM-DD, UTC). */
const today = () => new Date().toISOString().slice(0, 10);

/** A plan as the API returns it, with its current term worked out for `on`. */
export function toPlan(row: PlanRow, on: string = today()): Plan {
  const dates = {
    startedOn: row.startedOn,
    termMonths: row.termMonths,
    autoRenew: row.autoRenew,
    status: PlanStatusSchema.parse(row.status),
    endedOn: row.endedOn,
  };
  const ends = planEndsOn(dates);
  const current = dates.status === 'active' && (ends === null || on < ends);
  const term = current ? planTerm(dates, on) : null;
  const visitsUsed = term
    ? row.projects.filter(
        (p) =>
          p.planVisit &&
          p.completedOn >= term.startsOn &&
          (term.renewsOn === null || p.completedOn < term.renewsOn),
      ).length
    : 0;
  return {
    id: row.id,
    name: row.name,
    kind: PlanKindSchema.parse(row.kind),
    vendor: row.vendor,
    ...dates,
    priceCents: row.priceCents,
    billing: row.billing === null ? null : BillingSchema.parse(row.billing),
    includedVisits: row.includedVisits,
    visitLabel: row.visitLabel,
    discountPercent: row.discountPercent,
    laborWarrantyMonths: row.laborWarrantyMonths,
    priorityService: row.priorityService,
    waivedTripFee: row.waivedTripFee,
    notes: row.notes,
    components: row.components.flatMap((link) => (link.component ? [link.component] : [])),
    termStartsOn: term?.startsOn ?? null,
    renewsOn: term?.renewsOn ?? null,
    visitsUsed,
    paidCents: row.payments.reduce((sum, p) => sum + p.amountCents, 0),
  };
}

/** "Tune-up (Comfort Club)": the maintenance task for a plan's included visits. */
const visitTitle = (plan: { name: string; visitLabel: string | null }) => {
  const label = plan.visitLabel ?? 'visit';
  return `${label.charAt(0).toUpperCase()}${label.slice(1)} (${plan.name})`;
};

/**
 * Service plans: memberships, service contracts and home warranties. A plan's included
 * visits become a maintenance task, and jobs by its vendor while it's active count as done
 * under it (see plan-benefits.ts).
 */
export function createPlansService(db: Db, requireAccess: RequireAccess) {
  const plansOf = (homeId: number) =>
    db.orm.public.ServicePlan.where({ homeId })
      .include('vendor', (vendor) => vendor.select('id', 'name'))
      .include('components', (links) =>
        links
          .select('id')
          .include('component', (component) => component.select('id', 'name'))
          .orderBy((link) => link.id.asc()),
      )
      .include('projects', (projects) => projects.select('completedOn', 'planVisit'))
      .include('payments', (payments) => payments.select('amountCents'));

  async function checkComponents(homeId: number, ids: number[]): Promise<void> {
    if (ids.length === 0) return;
    const found = await db.orm.public.Component.where({ homeId })
      .where((c) => c.id.in(ids))
      .select('id')
      .all();
    const missing = ids.filter((id) => !found.some((c) => c.id === id));
    if (missing.length > 0) {
      throw invalidReference(`Component ${missing.join(', ')} not found in this home`);
    }
  }

  async function resolveVendor(tx: Tx, homeId: number, input: PlanInput): Promise<number | null> {
    if (input.vendorId !== null) {
      const vendor = await tx.orm.public.Vendor.where({ homeId, id: input.vendorId }).first();
      if (!vendor) throw invalidReference(`Vendor ${input.vendorId} not found in this home`);
      return input.vendorId;
    }
    return input.vendorName ? findOrCreateVendor(tx, homeId, input.vendorName) : null;
  }

  const fields = (input: PlanInput) => ({
    name: input.name,
    kind: input.kind,
    startedOn: input.startedOn,
    termMonths: input.termMonths,
    autoRenew: input.autoRenew,
    status: input.status,
    endedOn: input.endedOn,
    priceCents: input.priceCents,
    billing: input.billing,
    includedVisits: input.includedVisits,
    visitLabel: input.visitLabel,
    discountPercent: input.discountPercent,
    laborWarrantyMonths: input.laborWarrantyMonths,
    priorityService: input.priorityService,
    waivedTripFee: input.waivedTripFee,
    notes: input.notes,
  });

  /** Writes the covered components and keeps the included-visits maintenance task in step. */
  async function writeChildren(tx: Tx, homeId: number, planId: number, input: PlanInput) {
    await tx.orm.public.ServicePlanComponent.where({ servicePlanId: planId }).deleteAll();
    for (const componentId of new Set(input.componentIds)) {
      await tx.orm.public.ServicePlanComponent.create({ servicePlanId: planId, componentId });
    }
    const tasks = tx.orm.public.MaintenanceTask.where({ servicePlanId: planId });
    const wantsTask = input.status === 'active' && input.includedVisits && input.termMonths;
    if (!wantsTask) {
      await tasks.deleteAll();
      return;
    }
    const intervalMonths = Math.max(
      1,
      Math.round((input.termMonths ?? 12) / (input.includedVisits ?? 1)),
    );
    const title = visitTitle(input);
    const [existing] = await tasks.all();
    if (existing) {
      await tx.orm.public.MaintenanceTask.where({ id: existing.id }).update({
        title,
        intervalMonths,
      });
    } else {
      await tx.orm.public.MaintenanceTask.create({
        homeId,
        componentId: null,
        servicePlanId: planId,
        title,
        intervalMonths,
        lastDoneOn: null,
        notes: null,
      });
    }
  }

  const service = {
    /** Active plans first, then by name. */
    async list(userId: string, homeId: number): Promise<Plan[]> {
      await requireAccess(userId, homeId, 'view');
      const rows = await plansOf(homeId)
        .orderBy([(p) => p.name.asc(), (p) => p.id.asc()])
        .limit(500)
        .all();
      const plans = rows.map((row) => toPlan(row));
      return plans.toSorted(
        (a, b) => Number(b.status === 'active') - Number(a.status === 'active'),
      );
    },

    async get(userId: string, homeId: number, id: number): Promise<PlanDetail> {
      await requireAccess(userId, homeId, 'view');
      const row = await plansOf(homeId).where({ id }).first();
      if (!row) throw notFound(`Plan ${id} not found`);
      const projects = await db.orm.public.Project.where({ homeId, servicePlanId: id })
        .select('id', 'title', 'completedOn', 'costCents', 'planVisit')
        .orderBy([(p) => p.completedOn.desc(), (p) => p.id.desc()])
        .all();
      const payments = await db.orm.public.Payment.where({ homeId, servicePlanId: id })
        .include('project', (project) => project.select('id', 'title'))
        .include('servicePlan', (plan) => plan.select('id', 'name'))
        .include('vendor', (vendor) => vendor.select('id', 'name'))
        .orderBy([(p) => p.paidOn.asc(), (p) => p.id.asc()])
        .all();
      return { ...toPlan(row), projects, payments: payments.map(toPayment) };
    },

    async create(userId: string, homeId: number, input: PlanInput): Promise<PlanDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkComponents(homeId, input.componentIds);
      const id = await db.transaction(async (tx) => {
        const vendorId = await resolveVendor(tx, homeId, input);
        const row = await tx.orm.public.ServicePlan.create({ homeId, vendorId, ...fields(input) });
        await writeChildren(tx, homeId, row.id, input);
        return row.id;
      });
      return service.get(userId, homeId, id);
    },

    async update(
      userId: string,
      homeId: number,
      id: number,
      input: PlanInput,
    ): Promise<PlanDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkComponents(homeId, input.componentIds);
      await db.transaction(async (tx) => {
        const vendorId = await resolveVendor(tx, homeId, input);
        const row = await tx.orm.public.ServicePlan.where({ homeId, id }).update({
          vendorId,
          ...fields(input),
        });
        if (!row) throw notFound(`Plan ${id} not found`);
        await writeChildren(tx, homeId, id, input);
      });
      return service.get(userId, homeId, id);
    },

    /** Deletes the plan; its jobs and payments stay (no longer linked to it). */
    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.ServicePlan.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Plan ${id} not found`);
    },
  };
  return service;
}

export type PlansService = ReturnType<typeof createPlansService>;
