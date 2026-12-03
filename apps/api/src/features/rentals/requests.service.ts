import type { Db } from '@app/db';
import type { TenantRequest, TenantRequestInput } from '@app/shared';
import { invalidReference, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';
import { today, toRequest } from './leases.service.ts';

/** Fixes and upgrades tenants asked for, with what became of each. */
export function createRequestsService(db: Db, requireAccess: RequireAccess) {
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

  async function checkReferences(homeId: number, input: TenantRequestInput) {
    if (input.leaseId !== null) {
      const lease = await db.orm.public.Lease.where({ homeId, id: input.leaseId }).first();
      if (!lease) throw invalidReference(`Lease ${input.leaseId} not found in this home`);
    }
    if (input.projectId !== null) {
      const project = await db.orm.public.Project.where({ homeId, id: input.projectId }).first();
      if (!project) throw invalidReference(`Project ${input.projectId} not found in this home`);
    }
  }

  /** A done or declined request gets today as its resolved date unless one is given. */
  const fields = (input: TenantRequestInput) => ({
    ...input,
    resolvedOn:
      input.resolvedOn ?? (input.status === 'done' || input.status === 'declined' ? today() : null),
  });

  const service = {
    /** Newest first; `open` keeps only those not yet done or declined. */
    async list(userId: string, homeId: number, open = false): Promise<TenantRequest[]> {
      await requireAccess(userId, homeId, 'view');
      let requests = requestsOf(homeId);
      if (open) requests = requests.where((r) => r.status.in(['new', 'scheduled']));
      const rows = await requests
        .orderBy([(r) => r.requestedOn.desc(), (r) => r.id.desc()])
        .limit(2000)
        .all();
      return rows.map(toRequest);
    },

    async get(userId: string, homeId: number, id: number): Promise<TenantRequest> {
      await requireAccess(userId, homeId, 'view');
      const row = await requestsOf(homeId).where({ id }).first();
      if (!row) throw notFound(`Request ${id} not found`);
      return toRequest(row);
    },

    async create(userId: string, homeId: number, input: TenantRequestInput) {
      await requireAccess(userId, homeId, 'edit');
      await checkReferences(homeId, input);
      const row = await db.orm.public.TenantRequest.create({ homeId, ...fields(input) });
      return service.get(userId, homeId, row.id);
    },

    async update(userId: string, homeId: number, id: number, input: TenantRequestInput) {
      await requireAccess(userId, homeId, 'edit');
      await checkReferences(homeId, input);
      const row = await db.orm.public.TenantRequest.where({ homeId, id }).update(fields(input));
      if (!row) throw notFound(`Request ${id} not found`);
      return service.get(userId, homeId, id);
    },

    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.TenantRequest.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Request ${id} not found`);
    },
  };
  return service;
}

export type RequestsService = ReturnType<typeof createRequestsService>;
