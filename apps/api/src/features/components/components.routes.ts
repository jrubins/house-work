import { Router } from 'express';
import {
  AddComponentChecksInputSchema,
  ComponentCheckInputSchema,
  ComponentCheckParamsSchema,
  ComponentRoomNotesInputSchema,
  AddComponentPhotosInputSchema,
  ComponentPhotoInputSchema,
  ComponentPhotoParamsSchema,
  ComponentInputSchema,
  ComponentModelInputSchema,
  ComponentReplaceInputSchema,
  HomeItemParamsSchema,
  HomeParamsSchema,
} from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { ComponentsService } from './components.service.ts';

/** /homes/:homeId/components */
export function componentsRouter(service: ComponentsService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await service.list(currentUserId(req), homeId));
  });

  router.get('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    res.json(await service.get(currentUserId(req), homeId, id));
  });

  router.post('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(ComponentInputSchema, req.body);
    res.status(201).json(await service.create(currentUserId(req), homeId, input));
  });

  router.put('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(ComponentInputSchema, req.body);
    res.json(await service.update(currentUserId(req), homeId, id, input));
  });

  router.put('/:id/model', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(ComponentModelInputSchema, req.body);
    res.json(await service.setModel(currentUserId(req), homeId, id, input));
  });

  router.post('/:id/replace', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(ComponentReplaceInputSchema, req.body);
    res.json(await service.replace(currentUserId(req), homeId, id, input));
  });

  router.post('/:id/photos', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(AddComponentPhotosInputSchema, req.body);
    res.status(201).json(await service.addPhotos(currentUserId(req), homeId, id, input));
  });

  router.put('/:id/photos/:photoId', async (req, res) => {
    const { homeId, id, photoId } = validate(ComponentPhotoParamsSchema, req.params);
    const input = validate(ComponentPhotoInputSchema, req.body);
    res.json(await service.updatePhoto(currentUserId(req), homeId, id, photoId, input));
  });

  router.delete('/:id/photos/:photoId', async (req, res) => {
    const { homeId, id, photoId } = validate(ComponentPhotoParamsSchema, req.params);
    await service.removePhoto(currentUserId(req), homeId, id, photoId);
    res.status(204).end();
  });

  router.post('/:id/checks', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(AddComponentChecksInputSchema, req.body);
    res.status(201).json(await service.addChecks(currentUserId(req), homeId, id, input));
  });

  router.put('/:id/checks/:checkId', async (req, res) => {
    const { homeId, id, checkId } = validate(ComponentCheckParamsSchema, req.params);
    const input = validate(ComponentCheckInputSchema, req.body);
    res.json(await service.updateCheck(currentUserId(req), homeId, id, checkId, input));
  });

  router.delete('/:id/checks/:checkId', async (req, res) => {
    const { homeId, id, checkId } = validate(ComponentCheckParamsSchema, req.params);
    await service.removeCheck(currentUserId(req), homeId, id, checkId);
    res.status(204).end();
  });

  router.put('/:id/rooms', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(ComponentRoomNotesInputSchema, req.body);
    res.json(await service.setRoomNotes(currentUserId(req), homeId, id, input));
  });

  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });

  return router;
}
