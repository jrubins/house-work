import { Router } from 'express';
import { HomeParamsSchema } from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { SummaryService } from './summary.service.ts';

/** /homes/:homeId/summary */
export function summaryRouter(service: SummaryService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await service.get(currentUserId(req), homeId));
  });

  return router;
}
