import { Router } from 'express';
import {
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

  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });

  return router;
}
