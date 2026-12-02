import { Router } from 'express';
import {
  HomeItemParamsSchema,
  HomeParamsSchema,
  RoomInputSchema,
  RoomsInputSchema,
} from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { RoomsService } from './rooms.service.ts';

/** /homes/:homeId/rooms */
export function roomsRouter(service: RoomsService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await service.list(currentUserId(req), homeId));
  });

  router.post('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(RoomInputSchema, req.body);
    res.status(201).json(await service.create(currentUserId(req), homeId, input));
  });

  router.post('/batch', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(RoomsInputSchema, req.body);
    res.status(201).json(await service.createMany(currentUserId(req), homeId, input));
  });

  router.put('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(RoomInputSchema, req.body);
    res.json(await service.update(currentUserId(req), homeId, id, input));
  });

  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });

  return router;
}
