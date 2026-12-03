import { Router } from 'express';
import {
  AddAttachmentsInputSchema,
  AttachmentInputSchema,
  AttachmentParamsSchema,
  ProjectAttachmentsParamsSchema as ProjectParamsSchema,
} from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { AttachmentsService } from './attachments.service.ts';

/** /homes/:homeId/projects/:projectId/attachments */
export function attachmentsRouter(service: AttachmentsService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId, projectId } = validate(ProjectParamsSchema, req.params);
    res.json(await service.list(currentUserId(req), homeId, projectId));
  });

  router.post('/', async (req, res) => {
    const { homeId, projectId } = validate(ProjectParamsSchema, req.params);
    const input = validate(AddAttachmentsInputSchema, req.body);
    res.status(201).json(await service.add(currentUserId(req), homeId, projectId, input));
  });

  router.put('/:id', async (req, res) => {
    const { homeId, projectId, id } = validate(AttachmentParamsSchema, req.params);
    const input = validate(AttachmentInputSchema, req.body);
    res.json(await service.update(currentUserId(req), homeId, projectId, id, input));
  });

  router.delete('/:id', async (req, res) => {
    const { homeId, projectId, id } = validate(AttachmentParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, projectId, id);
    res.status(204).end();
  });

  return router;
}
