import type { Db } from '@app/db';
import { RoleSchema, type Role } from '@app/shared';
import { forbidden, notFound } from '../../lib/http-error.ts';

/** What an action needs: reading, changing records, or managing the household. */
export type Need = 'view' | 'edit' | 'own';

const RANK: Record<Role, number> = { viewer: 0, editor: 1, owner: 2 };
const NEEDED: Record<Need, number> = { view: 0, edit: 1, own: 2 };

const DENIED: Record<Exclude<Need, 'view'>, string> = {
  edit: 'You have view-only access to this home',
  own: 'Only owners can do this',
};

export interface Membership {
  memberId: number;
  role: Role;
}

/**
 * Checks that `userId` belongs to `homeId` with enough access. Every service calls this
 * before touching a home's data. Someone who isn't a member gets a 404 (the home doesn't
 * exist for them); a member without the role gets a 403.
 */
export function createAccess(db: Db) {
  return async function requireAccess(
    userId: string,
    homeId: number,
    need: Need,
  ): Promise<Membership> {
    const member = await db.orm.public.HomeMember.where({ homeId, userId })
      .select('id', 'role')
      .first();
    if (!member) throw notFound(`Home ${homeId} not found`);
    const role = RoleSchema.parse(member.role);
    if (need !== 'view' && RANK[role] < NEEDED[need]) throw forbidden(DENIED[need]);
    return { memberId: member.id, role };
  };
}

export type RequireAccess = ReturnType<typeof createAccess>;
