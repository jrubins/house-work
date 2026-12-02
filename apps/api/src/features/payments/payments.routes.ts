import { Router } from 'express';
import {
  AddPaymentsInputSchema,
  HomeItemParamsSchema,
  HomeParamsSchema,
  PaymentInputSchema,
  PaymentListQuerySchema,
} from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { PaymentsService } from './payments.service.ts';

/** /homes/:homeId/payments */
export function paymentsRouter(service: PaymentsService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const query = validate(PaymentListQuerySchema, req.query);
    res.json(await service.list(currentUserId(req), homeId, query));
  });

  router.post('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(AddPaymentsInputSchema, req.body);
    res.status(201).json(await service.add(currentUserId(req), homeId, input));
  });

  router.put('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(PaymentInputSchema, req.body);
    res.json(await service.update(currentUserId(req), homeId, id, input));
  });

  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });

  return router;
}
