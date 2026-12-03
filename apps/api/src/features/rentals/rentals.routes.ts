import { Router } from 'express';
import {
  AddRentPaymentsInputSchema,
  HomeItemParamsSchema,
  HomeParamsSchema,
  HomePeriodsInputSchema,
  LeaseInputSchema,
  LeaseRentParamsSchema,
  RentalSummaryQuerySchema,
  RequestListQuerySchema,
  TenantRequestInputSchema,
} from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { LeasesService } from './leases.service.ts';
import type { RequestsService } from './requests.service.ts';
import type { RentalSummaryService } from './summary.service.ts';

/** /homes/:homeId/periods */
export function periodsRouter(service: LeasesService): Router {
  const router = Router({ mergeParams: true });
  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await service.periods(currentUserId(req), homeId));
  });
  router.put('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(HomePeriodsInputSchema, req.body);
    res.json(await service.setPeriods(currentUserId(req), homeId, input));
  });
  return router;
}

/** /homes/:homeId/leases */
export function leasesRouter(service: LeasesService): Router {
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
    const input = validate(LeaseInputSchema, req.body);
    res.status(201).json(await service.create(currentUserId(req), homeId, input));
  });
  router.put('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(LeaseInputSchema, req.body);
    res.json(await service.update(currentUserId(req), homeId, id, input));
  });
  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });
  router.post('/:id/rent', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(AddRentPaymentsInputSchema, req.body);
    res.status(201).json(await service.addRent(currentUserId(req), homeId, id, input));
  });
  router.delete('/:id/rent/:rentId', async (req, res) => {
    const { homeId, id, rentId } = validate(LeaseRentParamsSchema, req.params);
    await service.removeRent(currentUserId(req), homeId, id, rentId);
    res.status(204).end();
  });
  return router;
}

/** /homes/:homeId/requests */
export function requestsRouter(service: RequestsService): Router {
  const router = Router({ mergeParams: true });
  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const { open } = validate(RequestListQuerySchema, req.query);
    res.json(await service.list(currentUserId(req), homeId, open ?? false));
  });
  router.post('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(TenantRequestInputSchema, req.body);
    res.status(201).json(await service.create(currentUserId(req), homeId, input));
  });
  router.put('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(TenantRequestInputSchema, req.body);
    res.json(await service.update(currentUserId(req), homeId, id, input));
  });
  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });
  return router;
}

/** /homes/:homeId/rental-summary?year= */
export function rentalSummaryRouter(service: RentalSummaryService): Router {
  const router = Router({ mergeParams: true });
  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const { year } = validate(RentalSummaryQuerySchema, req.query);
    res.json(await service.year(currentUserId(req), homeId, year));
  });
  return router;
}
