import { Router } from 'express';
import { FindQuerySchema, HomeParamsSchema } from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { FindService } from './find.service.ts';

/** /homes/:homeId/find?kind=vendor&name=… */
export function findRouter(service: FindService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const query = validate(FindQuerySchema, req.query);
    res.json(await service.find(currentUserId(req), homeId, query));
  });

  return router;
}
