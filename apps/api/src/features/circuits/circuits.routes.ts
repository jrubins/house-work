import { Router } from 'express';
import {
  AddCircuitsInputSchema,
  CircuitInputSchema,
  CircuitListQuerySchema,
  HomeItemParamsSchema,
  HomeParamsSchema,
} from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { CircuitsService } from './circuits.service.ts';

/** /homes/:homeId/circuits: breakers across the home's panels. */
export function circuitsRouter(service: CircuitsService): Router {
  const router = Router({ mergeParams: true });
  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const query = validate(CircuitListQuerySchema, req.query);
    res.json(await service.list(currentUserId(req), homeId, query));
  });
  router.put('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(CircuitInputSchema, req.body);
    res.json(await service.update(currentUserId(req), homeId, id, input));
  });
  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });
  return router;
}

/** /homes/:homeId/components/:id/circuits: one panel's directory. */
export function panelCircuitsRouter(service: CircuitsService): Router {
  const router = Router({ mergeParams: true });
  router.get('/', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    res.json(await service.directory(currentUserId(req), homeId, id));
  });
  router.post('/', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(AddCircuitsInputSchema, req.body);
    res.status(201).json(await service.add(currentUserId(req), homeId, id, input));
  });
  return router;
}
