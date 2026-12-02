import { Router } from 'express';
import { HomeParamsSchema } from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { TodosService } from './todos.service.ts';

/** /homes/:homeId/todos */
export function todosRouter(service: TodosService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await service.list(currentUserId(req), homeId));
  });

  return router;
}
