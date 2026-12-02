import { Router } from 'express';
import {
  AcceptInviteSchema,
  CreateHomeSchema,
  CreateInviteSchema,
  HomeItemParamsSchema,
  HomeParamsSchema,
  InviteTokenParamsSchema,
  UpdateHomeSchema,
  UpdateMemberSchema,
} from '@app/shared';
import { currentUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { HomesService } from './homes.service.ts';

/** /homes: the user's homes, their members and invites. */
export function homesRouter(homes: HomesService): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json(await homes.list(currentUserId(req)));
  });

  router.post('/', async (req, res) => {
    const input = validate(CreateHomeSchema, req.body);
    res.status(201).json(await homes.create(currentUserId(req), input));
  });

  router.get('/:homeId', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await homes.get(currentUserId(req), homeId));
  });

  router.put('/:homeId', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(UpdateHomeSchema, req.body);
    res.json(await homes.update(currentUserId(req), homeId, input));
  });

  router.delete('/:homeId', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    await homes.remove(currentUserId(req), homeId);
    res.status(204).end();
  });

  router.get('/:homeId/members', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await homes.members(currentUserId(req), homeId));
  });

  router.put('/:homeId/members/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    const input = validate(UpdateMemberSchema, req.body);
    res.json(await homes.updateMember(currentUserId(req), homeId, id, input));
  });

  router.delete('/:homeId/members/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await homes.removeMember(currentUserId(req), homeId, id);
    res.status(204).end();
  });

  router.get('/:homeId/invites', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    res.json(await homes.invites(currentUserId(req), homeId));
  });

  router.post('/:homeId/invites', async (req, res) => {
    const { homeId } = validate(HomeParamsSchema, req.params);
    const input = validate(CreateInviteSchema, req.body);
    res.status(201).json(await homes.createInvite(currentUserId(req), homeId, input));
  });

  router.delete('/:homeId/invites/:id', async (req, res) => {
    const { homeId, id } = validate(HomeItemParamsSchema, req.params);
    await homes.revokeInvite(currentUserId(req), homeId, id);
    res.status(204).end();
  });

  return router;
}

/** /invites/:token: opening and accepting an invite link. */
export function invitesRouter(homes: HomesService): Router {
  const router = Router();

  router.get('/:token', async (req, res) => {
    const { token } = validate(InviteTokenParamsSchema, req.params);
    res.json(await homes.previewInvite(currentUserId(req), token));
  });

  router.post('/:token/accept', async (req, res) => {
    const { token } = validate(InviteTokenParamsSchema, req.params);
    const input = validate(AcceptInviteSchema, req.body);
    res.json(await homes.acceptInvite(currentUserId(req), token, input));
  });

  return router;
}
