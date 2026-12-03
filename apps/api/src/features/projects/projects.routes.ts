import { Router } from 'express';
import {
  HomeItemParamsSchema,
  HomeParamsSchema,
  LogProjectInputSchema,
  ProjectInputSchema,
  ProjectInvoiceInputSchema,
  ProjectListQuerySchema,
  TaxTreatmentInputSchema,
} from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { ProjectsService } from './projects.service.ts';

/** /homes/:homeId/projects */
export function projectsRouter(service: ProjectsService): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const query = validate(ProjectListQuerySchema, req.query);
    res.json(await service.list(currentUserId(req), homeId, query));
  });

  router.get('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    res.json(await service.get(currentUserId(req), homeId, id));
  });

  router.post('/', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(LogProjectInputSchema, req.body);
    res.status(201).json(await service.create(currentUserId(req), homeId, input));
  });

  router.put('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(ProjectInputSchema, req.body);
    res.json(await service.update(currentUserId(req), homeId, id, input));
  });

  router.put('/:id/tax-treatment', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(TaxTreatmentInputSchema, req.body);
    res.json(await service.setTaxTreatment(currentUserId(req), homeId, id, input));
  });

  router.put('/:id/invoice', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(ProjectInvoiceInputSchema, req.body);
    res.json(await service.setInvoice(currentUserId(req), homeId, id, input));
  });

  router.delete('/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await service.remove(currentUserId(req), homeId, id);
    res.status(204).end();
  });

  return router;
}
