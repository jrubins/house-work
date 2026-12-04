import { Router } from 'express';
import { AddRoomPhotosInputSchema, HomeItemParamsSchema, PhotoPatchSchema } from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { PhotosService } from './photos.service.ts';

/** /homes/:homeId/photos: a photo wherever it's shown. */
export function photosRouter(service: PhotosService): Router {
  const router = Router({ mergeParams: true });
  router.get('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    res.json(await service.get(currentUserId(req), homeId, id));
  });
  router.patch('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const changes = validate(PhotoPatchSchema, req.body);
    res.json(await service.patch(currentUserId(req), homeId, id, changes));
  });
  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });
  return router;
}

/** /homes/:homeId/rooms/:id/photos */
export function roomPhotosRouter(service: PhotosService): Router {
  const router = Router({ mergeParams: true });
  router.post('/', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(AddRoomPhotosInputSchema, req.body);
    res.status(201).json(await service.addToRoom(currentUserId(req), homeId, id, input));
  });
  return router;
}
