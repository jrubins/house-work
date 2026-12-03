import type { Db } from '@app/db';
import {
  AttachmentKindSchema,
  type AddAttachmentsInput,
  type Attachment,
  type AttachmentInput,
} from '@app/shared';
import { notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';

type AttachmentRow = {
  id: number;
  kind: string;
  name: string;
  url: string;
  note: string | null;
};

export const toAttachment = (row: AttachmentRow): Attachment => ({
  id: row.id,
  kind: AttachmentKindSchema.parse(row.kind),
  name: row.name,
  url: row.url,
  note: row.note,
});

/** Files attached to a job: links to invoices, quotes, receipts, photos and manuals. */
export function createAttachmentsService(db: Db, requireAccess: RequireAccess) {
  const attachmentsOf = (homeId: number, projectId: number) =>
    db.orm.public.ProjectAttachment.where({ homeId, projectId });

  async function checkProject(homeId: number, projectId: number): Promise<void> {
    const project = await db.orm.public.Project.where({ homeId, id: projectId }).first();
    if (!project) throw notFound(`Project ${projectId} not found`);
  }

  const service = {
    /** In the order they were added. */
    async list(userId: string, homeId: number, projectId: number): Promise<Attachment[]> {
      await requireAccess(userId, homeId, 'view');
      await checkProject(homeId, projectId);
      const rows = await attachmentsOf(homeId, projectId)
        .orderBy([(a) => a.position.asc(), (a) => a.id.asc()])
        .all();
      return rows.map(toAttachment);
    },

    /** Adds files after the ones already attached; a link already attached is skipped. */
    async add(
      userId: string,
      homeId: number,
      projectId: number,
      input: AddAttachmentsInput,
    ): Promise<Attachment[]> {
      await requireAccess(userId, homeId, 'edit');
      await checkProject(homeId, projectId);
      const existing = await attachmentsOf(homeId, projectId).all();
      const urls = new Set(existing.map((a) => a.url));
      let position = Math.max(-1, ...existing.map((a) => a.position)) + 1;
      await db.transaction(async (tx) => {
        for (const attachment of input.attachments) {
          if (urls.has(attachment.url)) continue;
          urls.add(attachment.url);
          await tx.orm.public.ProjectAttachment.create({
            homeId,
            projectId,
            position: position++,
            ...attachment,
          });
        }
      });
      return service.list(userId, homeId, projectId);
    },

    async update(
      userId: string,
      homeId: number,
      projectId: number,
      id: number,
      input: AttachmentInput,
    ): Promise<Attachment> {
      await requireAccess(userId, homeId, 'edit');
      const row = await attachmentsOf(homeId, projectId).where({ id }).update(input);
      if (!row) throw notFound(`Attachment ${id} not found`);
      return toAttachment(row);
    },

    async remove(userId: string, homeId: number, projectId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await attachmentsOf(homeId, projectId).where({ id }).delete();
      if (!deleted) throw notFound(`Attachment ${id} not found`);
    },
  };
  return service;
}

export type AttachmentsService = ReturnType<typeof createAttachmentsService>;
