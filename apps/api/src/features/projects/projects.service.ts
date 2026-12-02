import * as Sentry from '@sentry/node';
import type { Db } from '@app/db';
import {
  CategorySchema,
  ComponentActionSchema,
  LineItemKindSchema,
  type ProjectDetail,
  type ProjectInvoiceInput,
  type ProjectInput,
  type ProjectListQuery,
  type ProjectSummary,
} from '@app/shared';
import { invalidReference, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';

type Ref = { id: number; name: string } | null;

type ProjectRow = {
  id: number;
  title: string;
  category: string;
  completedOn: string;
  costCents: number | null;
  invoiceNumber: string | null;
  invoiceUrl: string | null;
  noInvoice: boolean;
  warranty: string | null;
  room: Ref;
  vendor: Ref;
  components: { action: string; component: Ref }[];
};

const toSummary = (row: ProjectRow): ProjectSummary => ({
  id: row.id,
  title: row.title,
  category: CategorySchema.parse(row.category),
  completedOn: row.completedOn,
  costCents: row.costCents,
  invoiceNumber: row.invoiceNumber,
  invoiceUrl: row.invoiceUrl,
  noInvoice: row.noInvoice,
  warranty: row.warranty,
  room: row.room,
  vendor: row.vendor,
  components: row.components.flatMap((link) =>
    link.component ? [{ ...link.component, action: ComponentActionSchema.parse(link.action) }] : [],
  ),
});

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
      .include('components', (links) =>
        links
          .select('action')
          .include('component', (component) => component.select('id', 'name'))
          .orderBy((link) => link.id.asc()),
      );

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
    const ids = input.components.map((c) => c.componentId);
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

  /** Writes a project's components and line items, and moves install dates forward. */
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
  }

  const fields = (input: ProjectInput) => ({
    title: input.title,
    category: input.category,
    completedOn: input.completedOn,
    roomId: input.roomId,
    vendorId: input.vendorId,
    costCents: input.costCents,
    invoiceNumber: input.invoiceNumber,
    // A link means there is an invoice, whatever the checkbox says.
    invoiceUrl: input.invoiceUrl,
    noInvoice: input.invoiceUrl ? false : input.noInvoice,
    warranty: input.warranty,
    notes: input.notes,
  });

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
      const rows = await projects
        .orderBy([(p) => p.completedOn.desc(), (p) => p.id.desc()])
        .limit(5000)
        .all();
      return rows.map(toSummary);
    },

    async get(userId: string, homeId: number, id: number): Promise<ProjectDetail> {
      await requireAccess(userId, homeId, 'view');
      const row = await projectsOf(homeId)
        .where({ id })
        .include('lineItems', (items) =>
          items.orderBy([(item) => item.position.asc(), (item) => item.id.asc()]),
        )
        .first();
      if (!row) throw notFound(`Project ${id} not found`);
      const lineItems = row.lineItems.map((item) => ({
        id: item.id,
        kind: LineItemKindSchema.parse(item.kind),
        description: item.description,
        quantity: item.quantity,
        amountCents: item.amountCents,
      }));
      return {
        ...toSummary(row),
        notes: row.notes,
        lineItems,
        warnings: totalsWarning(row.costCents, lineItems),
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    },

    async create(userId: string, homeId: number, input: ProjectInput): Promise<ProjectDetail> {
      await requireAccess(userId, homeId, 'edit');
      await checkReferences(homeId, input);
      const id = await db.transaction(async (tx) => {
        const row = await tx.orm.public.Project.create({
          homeId,
          createdByUserId: userId,
          ...fields(input),
        });
        await writeChildren(tx, row.id, input);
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
        await writeChildren(tx, id, input);
      });
      return service.get(userId, homeId, id);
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

    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.Project.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Project ${id} not found`);
    },
  };
  return service;
}

export type ProjectsService = ReturnType<typeof createProjectsService>;
