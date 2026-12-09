import * as Sentry from '@sentry/node';
import type { Db } from '@app/db';
import {
  CategorySchema,
  ComponentActionSchema,
  LineItemKindSchema,
  HomeUseSchema,
  PaymentMethodSchema,
  TaxTreatmentSchema,
  homeUseOn,
  type HomePeriod,
  type TaxTreatmentInput,
  paymentTotals,
  WarrantyKindSchema,
  type ProjectDetail,
  type ProjectInvoiceInput,
  type LogProjectInput,
  type ProjectInput,
  type ProjectListQuery,
  type ProjectSummary,
} from '@app/shared';
import { conflict, invalidReference, notFound } from '../../lib/http-error.ts';
import { matchName, normalizeInvoiceNumber } from '../../lib/names.ts';
import { type NewUnit, replaceUnit } from '../components/units.ts';
import type { RequireAccess } from '../homes/access.ts';
import { applyPlanBenefits, discountWarning, findPlanFor } from '../plans/plan-benefits.ts';
import { toAttachment } from '../attachments/attachments.service.ts';
import { toPayment } from '../payments/payments.service.ts';
import { findOrCreateVendor } from '../vendors/find-or-create.ts';

type Ref = { id: number; name: string } | null;

type ProjectRow = {
  id: number;
  title: string;
  category: string;
  completedOn: string;
  dateApproximate: boolean;
  invoiceDate: string | null;
  costCents: number | null;
  costEstimated: boolean;
  amountPaidCents: number | null;
  paymentMethod: string | null;
  invoiceNumber: string | null;
  invoiceUrl: string | null;
  noInvoice: boolean;
  warranty: string | null;
  room: Ref;
  vendor: Ref;
  servicePlan: Ref;
  planVisit: boolean;
  taxTreatment: string | null;
  components: { action: string; component: Ref }[];
  payments: { id: number; paidOn: string; amountCents: number; method: string }[];
  attachments: { kind: string }[];
};

type Periods = readonly Pick<HomePeriod, 'use' | 'startedOn' | 'endedOn'>[];

const toSummary = (row: ProjectRow, periods: Periods): ProjectSummary => {
  const payments = row.payments.map((p) => ({ ...p, method: PaymentMethodSchema.parse(p.method) }));
  const totals = paymentTotals(payments, row.costCents);
  const itemized = payments.length > 0;
  return {
    id: row.id,
    title: row.title,
    category: CategorySchema.parse(row.category),
    completedOn: row.completedOn,
    dateApproximate: row.dateApproximate,
    invoiceDate: row.invoiceDate,
    costCents: row.costCents,
    costEstimated: row.costEstimated,
    amountPaidCents: itemized ? totals.paidCents : row.amountPaidCents,
    paymentMethod: itemized
      ? totals.method
      : row.paymentMethod === null
        ? null
        : PaymentMethodSchema.parse(row.paymentMethod),
    paymentCount: payments.length,
    paidOffOn: totals.paidOffOn,
    invoiceNumber: row.invoiceNumber,
    invoiceUrl: row.invoiceUrl,
    noInvoice: row.noInvoice,
    hasInvoice: row.invoiceUrl !== null || row.attachments.some((a) => a.kind === 'invoice'),
    attachmentCount: row.attachments.length,
    warranty: row.warranty,
    room: row.room,
    vendor: row.vendor,
    servicePlan: row.servicePlan,
    planVisit: row.planVisit,
    homeUse: homeUseOn(periods, row.completedOn),
    taxTreatment: row.taxTreatment === null ? null : TaxTreatmentSchema.parse(row.taxTreatment),
    components: row.components.flatMap((link) =>
      link.component
        ? [{ ...link.component, action: ComponentActionSchema.parse(link.action) }]
        : [],
    ),
  };
};

/** Formats cents for a warning: 467700 → "$4,677.00". */
const dollars = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

/** A warning when a project's line items don't add up to its total. */
function totalsWarning(costCents: number | null, lines: { amountCents: number }[]): string[] {
  if (costCents === null || lines.length === 0) return [];
  const sum = lines.reduce((total, line) => total + line.amountCents, 0);
  if (sum === costCents) return [];
  return [`The line items add up to ${dollars(sum)}, but the total is ${dollars(costCents)}.`];
}

/** Work that sets what's installed now: the component's install date follows it. */
const INSTALLING_ACTIONS = new Set(['replaced', 'installed']);

/**
 * Projects: the work done on a home, newest first. A project can name the room it was in, the
 * vendor who did it, the components it touched and the lines of its invoice.
 */
export function createProjectsService(db: Db, requireAccess: RequireAccess) {
  /** A home's projects with the names of what they refer to. */
  const projectsOf = (homeId: number) =>
    db.orm.public.Project.where({ homeId })
      .include('room', (room) => room.select('id', 'name'))
      .include('vendor', (vendor) => vendor.select('id', 'name'))
      .include('servicePlan', (plan) => plan.select('id', 'name'))
      .include('components', (links) =>
        links
          .select('action')
          .include('component', (component) => component.select('id', 'name'))
          .orderBy((link) => link.id.asc()),
      )
      .include('payments', (payments) => payments.select('id', 'paidOn', 'amountCents', 'method'))
      .include('attachments', (attachments) => attachments.select('kind'));

  /** How the home was used over time, to tell which jobs were done while it was rented. */
  const periodsOf = async (homeId: number): Promise<Periods> =>
    (await db.orm.public.HomePeriod.where({ homeId }).all()).map((p) => ({
      ...p,
      use: HomeUseSchema.parse(p.use),
    }));

  /** Rejects a room, vendor or component that isn't in this home. */
  async function checkReferences(homeId: number, input: ProjectInput): Promise<void> {
    if (input.roomId !== null) {
      const room = await db.orm.public.Room.where({ homeId, id: input.roomId }).first();
      if (!room) throw invalidReference(`Room ${input.roomId} not found in this home`);
    }
    if (input.vendorId !== null) {
      const vendor = await db.orm.public.Vendor.where({ homeId, id: input.vendorId }).first();
      if (!vendor) throw invalidReference(`Vendor ${input.vendorId} not found in this home`);
    }
    if (input.servicePlanId !== null) {
      const plan = await db.orm.public.ServicePlan.where({
        homeId,
        id: input.servicePlanId,
      }).first();
      if (!plan) throw invalidReference(`Plan ${input.servicePlanId} not found in this home`);
    }
    const ids = [
      ...input.components.map((c) => c.componentId),
      ...input.warranties.flatMap((w) => (w.componentId === null ? [] : [w.componentId])),
    ];
    if (ids.length > 0) {
      const found = await db.orm.public.Component.where({ homeId })
        .where((c) => c.id.in(ids))
        .select('id')
        .all();
      const missing = ids.filter((id) => !found.some((c) => c.id === id));
      if (missing.length > 0) {
        throw invalidReference(`Component ${missing.join(', ')} not found in this home`);
      }
    }
  }

  type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

  /**
   * Links a job to the service plan it was done under (the one given, or the vendor's plan
   * that covered the date) and applies the plan's benefits.
   */
  async function linkPlan(
    tx: Tx,
    homeId: number,
    projectId: number,
    input: Pick<ProjectInput, 'servicePlanId' | 'vendorId' | 'completedOn' | 'planVisit'>,
  ): Promise<void> {
    const planId =
      input.servicePlanId ?? (await findPlanFor(tx, homeId, input.vendorId, input.completedOn));
    await tx.orm.public.Project.where({ id: projectId }).update({ servicePlanId: planId });
    if (planId !== null) await applyPlanBenefits(tx, projectId, planId, input);
  }

  /** Writes a project's components, line items and warranties, and moves install dates forward. */
  async function writeChildren(tx: Tx, projectId: number, input: ProjectInput): Promise<void> {
    for (const link of input.components) {
      await tx.orm.public.ProjectComponent.create({
        projectId,
        componentId: link.componentId,
        action: link.action,
      });
      if (INSTALLING_ACTIONS.has(link.action)) {
        const component = tx.orm.public.Component.where({ id: link.componentId });
        const update = { installedOn: input.completedOn };
        await component.where((c) => c.installedOn.isNull()).updateAll(update);
        await component.where((c) => c.installedOn.lt(input.completedOn)).updateAll(update);
      }
    }
    for (const [position, item] of input.lineItems.entries()) {
      await tx.orm.public.ProjectLineItem.create({
        projectId,
        position,
        kind: item.kind,
        description: item.description,
        quantity: item.quantity,
        amountCents: item.amountCents,
      });
    }
    for (const [position, warranty] of input.warranties.entries()) {
      await tx.orm.public.Warranty.create({
        projectId,
        componentId: warranty.componentId,
        position,
        kind: warranty.kind,
        expiresOn: warranty.expiresOn,
        lifetime: warranty.lifetime,
        note: warranty.note,
      });
    }
  }

  const fields = (input: ProjectInput) => ({
    planVisit: input.planVisit,
    taxTreatment: input.taxTreatment,
    title: input.title,
    category: input.category,
    completedOn: input.completedOn,
    dateApproximate: input.dateApproximate,
    invoiceDate: input.invoiceDate,
    roomId: input.roomId,
    vendorId: input.vendorId,
    costCents: input.costCents,
    costEstimated: input.costEstimated,
    amountPaidCents: input.amountPaidCents,
    paymentMethod: input.paymentMethod,
    invoiceNumber: input.invoiceNumber,
    // A link means there is an invoice, whatever the checkbox says.
    invoiceUrl: input.invoiceUrl,
    noInvoice: input.invoiceUrl ? false : input.noInvoice,
    warranty: input.warranty,
    notes: input.notes,
  });

  /** The id of the home's room with this name (ignoring case and punctuation), or a new room. */
  async function findOrCreateRoom(tx: Tx, homeId: number, name: string): Promise<number> {
    const rooms = await tx.orm.public.Room.where({ homeId }).select('id', 'name').all();
    const match = rooms.find((room) => matchName(name, room.name) === 'exact');
    if (match) return match.id;
    return (await tx.orm.public.Room.create({ homeId, name: name.trim(), floor: null })).id;
  }

  type NewComponent = NonNullable<LogProjectInput['newComponents']>[number];

  /**
   * The id of the home's component with this name (preferring one in the project's room), or
   * a new component with the details given.
   */
  async function findOrCreateComponent(
    tx: Tx,
    homeId: number,
    named: NewComponent,
    defaults: { roomId: number | null; category: string },
  ): Promise<{ id: number; created: boolean }> {
    const existing = await tx.orm.public.Component.where({ homeId })
      .select('id', 'name', 'roomId')
      .all();
    const matches = existing.filter((c) => matchName(named.name, c.name) === 'exact');
    const match = matches.find((c) => c.roomId === defaults.roomId) ?? matches[0];
    if (match) return { id: match.id, created: false };
    const created = await tx.orm.public.Component.create({
      homeId,
      name: named.name,
      category: defaults.category,
      roomId: defaults.roomId,
      location: named.location,
      make: named.make,
      model: named.model,
      serialNumber: named.serialNumber,
      installedOn: null,
      expectedLifeYears: named.expectedLifeYears,
      warrantyExpiresOn: null,
      notes: null,
    });
    return { id: created.id, created: true };
  }

  /** Refuses an invoice number already logged for the same vendor (or for no vendor). */
  async function rejectDuplicate(
    tx: Tx,
    homeId: number,
    vendorId: number | null,
    invoiceNumber: string | null,
  ): Promise<void> {
    if (!invoiceNumber) return;
    const wanted = normalizeInvoiceNumber(invoiceNumber);
    const candidates = await tx.orm.public.Project.where({ homeId })
      .where((p) => p.invoiceNumber.isNotNull())
      .select('id', 'title', 'vendorId', 'invoiceNumber')
      .all();
    const duplicate = candidates.find(
      (p) =>
        p.vendorId === vendorId &&
        p.invoiceNumber !== null &&
        normalizeInvoiceNumber(p.invoiceNumber) === wanted,
    );
    if (duplicate) {
      throw conflict(
        `Invoice ${invoiceNumber} from this vendor is already logged as “${duplicate.title}” (project ${duplicate.id}).`,
      );
    }
  }

  const service = {
    async list(
      userId: string,
      homeId: number,
      query: ProjectListQuery = {},
    ): Promise<ProjectSummary[]> {
      await requireAccess(userId, homeId, 'view');
      let projects = projectsOf(homeId);
      if (query.category) projects = projects.where({ category: query.category });
      if (query.roomId) projects = projects.where({ roomId: query.roomId });
      if (query.vendorId) projects = projects.where({ vendorId: query.vendorId });
      const { componentId } = query;
      if (componentId) {
        projects = projects.where((p) => p.components.some((c) => c.componentId.eq(componentId)));
      }
      const periods = await periodsOf(homeId);
      const rows = await projects
        .orderBy([(p) => p.completedOn.desc(), (p) => p.id.desc()])
        .limit(5000)
        .all();
      const wanted = query.invoiceNumber ? normalizeInvoiceNumber(query.invoiceNumber) : null;
      return rows
        .filter(
          (row) =>
            wanted === null ||
            (row.invoiceNumber !== null && normalizeInvoiceNumber(row.invoiceNumber) === wanted),
        )
        .map((row) => toSummary(row, periods));
    },

    async get(userId: string, homeId: number, id: number): Promise<ProjectDetail> {
      await requireAccess(userId, homeId, 'view');
      const row = await projectsOf(homeId)
        .where({ id })
        .include('lineItems', (items) =>
          items.orderBy([(item) => item.position.asc(), (item) => item.id.asc()]),
        )
        .include('warranties', (warranties) =>
          warranties
            .include('component', (component) => component.select('id', 'name'))
            .orderBy([(w) => w.position.asc(), (w) => w.id.asc()]),
        )
        .first();
      if (!row) throw notFound(`Project ${id} not found`);
      const payments = await db.orm.public.Payment.where({ homeId, projectId: id })
        .include('project', (project) => project.select('id', 'title'))
        .include('servicePlan', (plan) => plan.select('id', 'name'))
        .include('vendor', (vendor) => vendor.select('id', 'name'))
        .orderBy([(p) => p.paidOn.asc(), (p) => p.id.asc()])
        .all();
      const plan = row.servicePlan
        ? await db.orm.public.ServicePlan.where({ id: row.servicePlan.id })
            .select('name', 'discountPercent')
            .first()
        : null;
      const lineItems = row.lineItems.map((item) => ({
        id: item.id,
        kind: LineItemKindSchema.parse(item.kind),
        description: item.description,
        quantity: item.quantity,
        amountCents: item.amountCents,
      }));
      return {
        ...toSummary(row, await periodsOf(homeId)),
        notes: row.notes,
        lineItems,
        warranties: row.warranties.map((w) => ({
          id: w.id,
          kind: WarrantyKindSchema.parse(w.kind),
          expiresOn: w.expiresOn,
          lifetime: w.lifetime,
          note: w.note,
          component: w.component,
        })),
        payments: payments.map(toPayment),
        attachments: (
          await db.orm.public.ProjectAttachment.where({ homeId, projectId: id })
            .orderBy([(a) => a.position.asc(), (a) => a.id.asc()])
            .all()
        ).map(toAttachment),
        warnings: [
          ...totalsWarning(row.costCents, lineItems),
          ...discountWarning(plan, lineItems),
          ...(row.planVisit && !row.servicePlan
            ? ['Marked as a plan visit, but no plan of this vendor covered the date.']
            : []),
        ],
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    },

    /**
     * Logs work in one transaction. The room, vendor and new components may be given by name:
     * each is matched to an existing record or created, so a failure leaves nothing behind.
     * The same vendor's invoice number can't be logged twice unless allowDuplicate is set.
     */
    async create(userId: string, homeId: number, input: LogProjectInput): Promise<ProjectDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkReferences(homeId, input);
      const id = await db.transaction(async (tx) => {
        const roomId =
          input.roomId ??
          (input.roomName ? await findOrCreateRoom(tx, homeId, input.roomName) : null);
        const vendorId =
          input.vendorId ??
          (input.vendorName ? await findOrCreateVendor(tx, homeId, input.vendorName) : null);
        const components = [...input.components];
        // Existing components this job replaced, with the new unit's details if given.
        const replaced: (Omit<NewUnit, 'replacedOn'> & { componentId: number })[] = input.components
          .filter((c) => c.action === 'replaced')
          .map((c) => ({
            componentId: c.componentId,
            make: null,
            model: null,
            serialNumber: null,
          }));
        for (const named of input.newComponents ?? []) {
          const { id: componentId, created } = await findOrCreateComponent(tx, homeId, named, {
            roomId,
            category: named.category ?? input.category,
          });
          if (components.some((c) => c.componentId === componentId)) {
            throw invalidReference(`“${named.name}” is listed twice`);
          }
          components.push({ componentId, action: named.action });
          if (!created && named.action === 'replaced') {
            const { make, model, serialNumber } = named;
            replaced.push({ componentId, make, model, serialNumber });
          }
        }
        if (!input.allowDuplicate) await rejectDuplicate(tx, homeId, vendorId, input.invoiceNumber);

        // Archive each outgoing unit, so earlier work stays with the unit it was done on.
        for (const { componentId, ...unit } of replaced) {
          await replaceUnit(tx, homeId, componentId, { replacedOn: input.completedOn, ...unit });
        }

        // A warranty may name the component it covers (including one created just above).
        const homeComponents = input.warranties.some((w) => w.componentName)
          ? await tx.orm.public.Component.where({ homeId }).select('id', 'name').all()
          : [];
        const warranties = input.warranties.map(({ componentName, ...warranty }) => {
          if (warranty.componentId !== null || !componentName) return warranty;
          const match = homeComponents.find((c) => matchName(componentName, c.name) === 'exact');
          if (!match)
            throw invalidReference(`No component called “${componentName}” for the warranty`);
          return { ...warranty, componentId: match.id };
        });

        const resolved = { ...input, roomId, vendorId, components, warranties };
        const row = await tx.orm.public.Project.create({
          homeId,
          createdByUserId: userId,
          ...fields(resolved),
        });
        await writeChildren(tx, row.id, resolved);
        await linkPlan(tx, homeId, row.id, resolved);
        for (const [position, attachment] of input.attachments.entries()) {
          await tx.orm.public.ProjectAttachment.create({
            homeId,
            projectId: row.id,
            position,
            ...attachment,
          });
        }
        for (const payment of input.payments) {
          await tx.orm.public.Payment.create({
            homeId,
            projectId: row.id,
            vendorId,
            ...payment,
          });
        }
        return row.id;
      });
      // Custom metric (a no-op while Sentry is disabled).
      Sentry.metrics.count('projects.logged', 1);
      return service.get(userId, homeId, id);
    },

    /** Replaces the project, including its components and line items. */
    async update(
      userId: string,
      homeId: number,
      id: number,
      input: ProjectInput,
    ): Promise<ProjectDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkReferences(homeId, input);
      await db.transaction(async (tx) => {
        const row = await tx.orm.public.Project.where({ homeId, id }).update(fields(input));
        if (!row) throw notFound(`Project ${id} not found`);
        await tx.orm.public.ProjectComponent.where({ projectId: id }).deleteAll();
        await tx.orm.public.ProjectLineItem.where({ projectId: id }).deleteAll();
        await tx.orm.public.Warranty.where({ projectId: id }).deleteAll();
        await writeChildren(tx, id, input);
        await linkPlan(tx, homeId, id, input);
      });
      return service.get(userId, homeId, id);
    },

    /**
     * Projects with part of their total still owed (amount paid below the total), newest first.
     * An empty amount paid with no payments means paid in full, so those are left out.
     */
    async balances(
      userId: string,
      homeId: number,
    ): Promise<{ project: ProjectSummary; balanceCents: number }[]> {
      const projects = await service.list(userId, homeId);
      return projects.flatMap((project) =>
        project.amountPaidCents !== null &&
        project.costCents !== null &&
        project.amountPaidCents < project.costCents
          ? [{ project, balanceCents: project.costCents - project.amountPaidCents }]
          : [],
      );
    },

    /**
     * Projects whose line items don't add up to their total (projects with no total or no
     * line items are left out), newest first.
     */
    async mismatchedTotals(
      userId: string,
      homeId: number,
    ): Promise<{ project: ProjectSummary; lineItemsTotalCents: number }[]> {
      const projects = await service.list(userId, homeId);
      const ids = projects.map((p) => p.id);
      if (ids.length === 0) return [];
      const lines = await db.orm.public.ProjectLineItem.where((line) => line.projectId.in(ids))
        .select('projectId', 'amountCents')
        .all();
      return projects.flatMap((project) => {
        const own = lines.filter((line) => line.projectId === project.id);
        if (project.costCents === null || own.length === 0) return [];
        const lineItemsTotalCents = own.reduce((total, line) => total + line.amountCents, 0);
        return lineItemsTotalCents === project.costCents ? [] : [{ project, lineItemsTotalCents }];
      });
    },

    /** Records where the invoice is (or that there is none), leaving the rest as it is. */
    async setInvoice(
      userId: string,
      homeId: number,
      id: number,
      input: ProjectInvoiceInput,
    ): Promise<ProjectDetail> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.Project.where({ homeId, id }).update({
        invoiceUrl: input.invoiceUrl,
        noInvoice: input.invoiceUrl ? false : input.noInvoice,
      });
      if (!row) throw notFound(`Project ${id} not found`);
      return service.get(userId, homeId, id);
    },

    /** Marks a rental's job as a repair or an improvement, leaving the rest as it is. */
    async setTaxTreatment(
      userId: string,
      homeId: number,
      id: number,
      input: TaxTreatmentInput,
    ): Promise<ProjectDetail> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.Project.where({ homeId, id }).update(input);
      if (!row) throw notFound(`Project ${id} not found`);
      return service.get(userId, homeId, id);
    },

    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.Project.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Project ${id} not found`);
    },
  };
  return service;
}

export type ProjectsService = ReturnType<typeof createProjectsService>;
