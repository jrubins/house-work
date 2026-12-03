import { Router } from 'express';
import { ChecklistAnswerInputSchema, ChecklistParamsSchema, HomeParamsSchema } from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { ChecklistService } from './checklist.service.ts';

/** /homes/:homeId/checklist */
export function checklistRouter(service: ChecklistService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await service.get(currentUserId(req), homeId));
  });

  router.put('/:key', async (req, res) => {
    const { homeId, key } = validate(ChecklistParamsSchema, req.params);
    const input = validate(ChecklistAnswerInputSchema, req.body);
    res.json(await service.setAnswer(currentUserId(req), homeId, key, input));
  });

  return router;
}
