import type { Db } from '@app/db';
import {
  DocumentKindSchema,
  type AddDocumentsInput,
  type HomeDocument,
  type HomeDocumentInput,
} from '@app/shared';
import { invalidReference, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';

type DocumentRow = {
  id: number;
  kind: string;
  name: string;
  url: string;
  expiresOn: string | null;
  note: string | null;
  leaseId: number | null;
};

const toDocument = (row: DocumentRow): HomeDocument => ({
  id: row.id,
  kind: DocumentKindSchema.parse(row.kind),
  name: row.name,
  url: row.url,
  expiresOn: row.expiresOn,
  note: row.note,
  leaseId: row.leaseId,
});

/** Paperwork about the home itself (insurance, deed, permits, leases), as links. */
export function createDocumentsService(db: Db, requireAccess: RequireAccess) {
  async function checkLease(homeId: number, leaseId: number | null) {
    if (leaseId === null) return;
    const lease = await db.orm.public.Lease.where({ homeId, id: leaseId }).first();
    if (!lease) throw invalidReference(`Lease ${leaseId} not found in this home`);
  }

  const service = {
    /** By kind, then newest expiry first. */
    async list(userId: string, homeId: number): Promise<HomeDocument[]> {
      await requireAccess(userId, homeId, 'view');
      const rows = await db.orm.public.HomeDocument.where({ homeId })
        .orderBy([(d) => d.kind.asc(), (d) => d.id.desc()])
        .limit(2000)
        .all();
      return rows
        .map(toDocument)
        .toSorted(
          (a, b) =>
            a.kind.localeCompare(b.kind) || (b.expiresOn ?? '').localeCompare(a.expiresOn ?? ''),
        );
    },

    /** Adds documents; a link already listed for the home is skipped. */
    async add(userId: string, homeId: number, input: AddDocumentsInput): Promise<HomeDocument[]> {
      await requireAccess(userId, homeId, 'edit');
      for (const document of input.documents) await checkLease(homeId, document.leaseId);
      const urls = new Set(
        (await db.orm.public.HomeDocument.where({ homeId }).select('url').all()).map((d) => d.url),
      );
      await db.transaction(async (tx) => {
        for (const document of input.documents) {
          if (urls.has(document.url)) continue;
          urls.add(document.url);
          await tx.orm.public.HomeDocument.create({ homeId, ...document });
        }
      });
      return service.list(userId, homeId);
    },

    async update(
      userId: string,
      homeId: number,
      id: number,
      input: HomeDocumentInput,
    ): Promise<HomeDocument> {
      await requireAccess(userId, homeId, 'edit');
      await checkLease(homeId, input.leaseId);
      const row = await db.orm.public.HomeDocument.where({ homeId, id }).update(input);
      if (!row) throw notFound(`Document ${id} not found`);
      return toDocument(row);
    },

    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.HomeDocument.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Document ${id} not found`);
    },
  };
  return service;
}

export type DocumentsService = ReturnType<typeof createDocumentsService>;
