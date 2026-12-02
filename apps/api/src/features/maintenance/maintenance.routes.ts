import { Router } from 'express';
import {
  HomeItemParamsSchema,
  HomeParamsSchema,
  MaintenanceDoneSchema,
  MaintenanceInputSchema,
} from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { MaintenanceService } from './maintenance.service.ts';

/** /homes/:homeId/maintenance */
export function maintenanceRouter(service: MaintenanceService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await service.list(currentUserId(req), homeId));
  });

  router.post('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(MaintenanceInputSchema, req.body);
    res.status(201).json(await service.create(currentUserId(req), homeId, input));
  });

  router.put('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(MaintenanceInputSchema, req.body);
    res.json(await service.update(currentUserId(req), homeId, id, input));
  });

  router.post('/:id/done', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(MaintenanceDoneSchema, req.body ?? {});
    res.json(await service.markDone(currentUserId(req), homeId, id, input));
  });

  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });

  return router;
}
