import { createHash, randomBytes } from 'node:crypto';
import type { Db } from '@app/db';
import {
  RoleSchema,
  type AcceptInvite,
  type CreatedInvite,
  type CreateHome,
  type CreateInvite,
  type Home,
  type Invite,
  type InvitePreview,
  type InviteStatus,
  type Member,
  type Role,
  type UpdateHome,
  type UpdateMember,
  HomeUseSchema,
  homeUseOn,
} from '@app/shared';
import { conflict, gone, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from './access.ts';

/** How long an invite link works. */
const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

type HomeRow = {
  id: number;
  name: string;
  address: string | null;
  yearBuilt: number | null;
  createdAt: Date;
};

type PeriodRow = { use: string; startedOn: string; endedOn: string | null };

const toHome = (row: HomeRow, role: Role, periods: readonly PeriodRow[]): Home => {
  const uses = periods.map((p) => ({ ...p, use: HomeUseSchema.parse(p.use) }));
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    yearBuilt: row.yearBuilt,
    role,
    currentUse: homeUseOn(uses, new Date().toISOString().slice(0, 10)),
    hasRental: uses.some((p) => p.use === 'rental'),
    createdAt: row.createdAt.toISOString(),
  };
};

type InviteRow = {
  id: number;
  role: string;
  label: string | null;
  createdAt: Date;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
};

function inviteStatus(row: InviteRow, now = new Date()): InviteStatus {
  if (row.acceptedAt) return 'accepted';
  if (row.revokedAt) return 'revoked';
  if (row.expiresAt <= now) return 'expired';
  return 'pending';
}

const toInvite = (row: InviteRow): Invite => ({
  id: row.id,
  role: RoleSchema.parse(row.role),
  label: row.label,
  createdAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt.toISOString(),
  status: inviteStatus(row),
});

/** Invite links carry a random token; only its hash is stored. */
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Homes and who belongs to them. Every method takes the acting user's ID; a home the user
 * doesn't belong to is reported as not found.
 */
export function createHomesService(db: Db, requireAccess: RequireAccess, webUrl: string) {
  const periodsOf = (homeId: number) => db.orm.public.HomePeriod.where({ homeId }).all();

  /** Owners left in a home if `exceptMemberId` stopped being one. */
  async function otherOwners(homeId: number, exceptMemberId: number): Promise<number> {
    const owners = await db.orm.public.HomeMember.where({ homeId, role: 'owner' })
      .select('id')
      .all();
    return owners.filter((owner) => owner.id !== exceptMemberId).length;
  }

  return {
    async list(userId: string): Promise<Home[]> {
      const memberships = await db.orm.public.HomeMember.where({ userId })
        .select('role', 'homeId')
        .include('home', (home) =>
          home
            .select('id', 'name', 'address', 'yearBuilt', 'createdAt')
            .include('periods', (periods) => periods.select('use', 'startedOn', 'endedOn')),
        )
        .orderBy([(m) => m.createdAt.asc(), (m) => m.id.asc()])
        .all();
      // The foreign key guarantees the home; the ORM types every to-one include as nullable.
      return memberships.flatMap((m) =>
        m.home ? [toHome(m.home, RoleSchema.parse(m.role), m.home.periods)] : [],
      );
    },

    async get(userId: string, homeId: number): Promise<Home> {
      const { role } = await requireAccess(userId, homeId, 'view');
      const row = await db.orm.public.Home.first({ id: homeId });
      if (!row) throw notFound(`Home ${homeId} not found`);
      return toHome(row, role, await periodsOf(homeId));
    },

    /** The name the user goes by in their homes (the most recent one they joined), if any. */
    async displayNameFor(userId: string): Promise<string | null> {
      const member = await db.orm.public.HomeMember.where({ userId })
        .orderBy([(m) => m.createdAt.desc(), (m) => m.id.desc()])
        .first();
      return member?.displayName ?? null;
    },

    async create(userId: string, input: CreateHome): Promise<Home> {
      const { displayName, ...fields } = input;
      const home = await db.transaction(async (tx) => {
        const row = await tx.orm.public.Home.create({
          name: fields.name,
          address: fields.address,
          yearBuilt: fields.yearBuilt,
        });
        await tx.orm.public.HomeMember.create({
          homeId: row.id,
          userId,
          role: 'owner',
          displayName,
        });
        return row;
      });
      return toHome(home, 'owner', []);
    },

    async update(userId: string, homeId: number, input: UpdateHome): Promise<Home> {
      const { role } = await requireAccess(userId, homeId, 'own');
      const row = await db.orm.public.Home.where({ id: homeId }).update({
        name: input.name,
        address: input.address,
        yearBuilt: input.yearBuilt,
      });
      if (!row) throw notFound(`Home ${homeId} not found`);
      return toHome(row, role, await periodsOf(homeId));
    },

    async remove(userId: string, homeId: number): Promise<void> {
      await requireAccess(userId, homeId, 'own');
      // Rooms, vendors, components, projects, members and invites cascade with the home.
      await db.orm.public.Home.where({ id: homeId }).delete();
    },

    // --- Members ------------------------------------------------------------------------------

    async members(userId: string, homeId: number): Promise<Member[]> {
      await requireAccess(userId, homeId, 'view');
      const rows = await db.orm.public.HomeMember.where({ homeId })
        .orderBy([(m) => m.createdAt.asc(), (m) => m.id.asc()])
        .all();
      return rows.map((row) => ({
        id: row.id,
        displayName: row.displayName,
        role: RoleSchema.parse(row.role),
        joinedAt: row.createdAt.toISOString(),
        isYou: row.userId === userId,
      }));
    },

    async updateMember(
      userId: string,
      homeId: number,
      memberId: number,
      input: UpdateMember,
    ): Promise<Member> {
      await requireAccess(userId, homeId, 'own');
      const member = await db.orm.public.HomeMember.where({ homeId, id: memberId }).first();
      if (!member) throw notFound(`Member ${memberId} not found`);
      if (input.role !== 'owner' && member.role === 'owner') {
        if ((await otherOwners(homeId, memberId)) === 0) {
          throw conflict('A home needs at least one owner');
        }
      }
      const row = await db.orm.public.HomeMember.where({ homeId, id: memberId }).update({
        role: input.role,
      });
      if (!row) throw notFound(`Member ${memberId} not found`);
      return {
        id: row.id,
        displayName: row.displayName,
        role: RoleSchema.parse(row.role),
        joinedAt: row.createdAt.toISOString(),
        isYou: row.userId === userId,
      };
    },

    /** Owners can remove anyone; anyone can remove themselves (leave the home). */
    async removeMember(userId: string, homeId: number, memberId: number): Promise<void> {
      const me = await requireAccess(userId, homeId, 'view');
      if (me.memberId !== memberId) await requireAccess(userId, homeId, 'own');
      const member = await db.orm.public.HomeMember.where({ homeId, id: memberId }).first();
      if (!member) throw notFound(`Member ${memberId} not found`);
      if (member.role === 'owner' && (await otherOwners(homeId, memberId)) === 0) {
        throw conflict('A home needs at least one owner. Make someone else an owner first.');
      }
      await db.orm.public.HomeMember.where({ homeId, id: memberId }).delete();
    },

    // --- Invites ------------------------------------------------------------------------------

    /** Invites that haven't been used or revoked, newest first. */
    async invites(userId: string, homeId: number): Promise<Invite[]> {
      await requireAccess(userId, homeId, 'own');
      const rows = await db.orm.public.HomeInvite.where({ homeId })
        .where((i) => i.acceptedAt.isNull())
        .where((i) => i.revokedAt.isNull())
        .orderBy([(i) => i.createdAt.desc(), (i) => i.id.desc()])
        .limit(100)
        .all();
      return rows.map(toInvite);
    },

    async createInvite(
      userId: string,
      homeId: number,
      input: CreateInvite,
    ): Promise<CreatedInvite> {
      await requireAccess(userId, homeId, 'own');
      const token = randomBytes(24).toString('base64url');
      const row = await db.orm.public.HomeInvite.create({
        homeId,
        tokenHash: hashToken(token),
        role: input.role,
        label: input.label,
        createdByUserId: userId,
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
        acceptedAt: null,
        acceptedByUserId: null,
        revokedAt: null,
      });
      return { invite: toInvite(row), url: `${webUrl}/invite/${token}` };
    },

    async revokeInvite(userId: string, homeId: number, inviteId: number): Promise<void> {
      await requireAccess(userId, homeId, 'own');
      const row = await db.orm.public.HomeInvite.where({ homeId, id: inviteId })
        .where((i) => i.acceptedAt.isNull())
        .update({ revokedAt: new Date() });
      if (!row) throw notFound(`Invite ${inviteId} not found`);
    },

    /** What an invite link leads to. Anyone signed in who holds the link may look. */
    async previewInvite(userId: string, token: string): Promise<InvitePreview> {
      const invite = await db.orm.public.HomeInvite.where({ tokenHash: hashToken(token) })
        .include('home', (home) => home.select('id', 'name'))
        .first();
      if (!invite?.home) throw notFound('This invite link isn’t valid');
      const [inviter, membership] = await Promise.all([
        db.orm.public.HomeMember.where({ homeId: invite.homeId, userId: invite.createdByUserId })
          .select('displayName')
          .first(),
        db.orm.public.HomeMember.where({ homeId: invite.homeId, userId }).select('id').first(),
      ]);
      return {
        homeName: invite.home.name,
        role: RoleSchema.parse(invite.role),
        invitedBy: inviter?.displayName ?? null,
        status: inviteStatus(invite),
        memberOfHomeId: membership ? invite.homeId : null,
      };
    },

    /** Joins the invite's home. Already a member: returns the home and leaves the invite unused. */
    async acceptInvite(userId: string, token: string, input: AcceptInvite): Promise<Home> {
      return db.transaction(async (tx) => {
        const invite = await tx.orm.public.HomeInvite.where({ tokenHash: hashToken(token) })
          .forUpdate()
          .first();
        if (!invite) throw notFound('This invite link isn’t valid');
        const home = await tx.orm.public.Home.first({ id: invite.homeId });
        if (!home) throw notFound('This invite link isn’t valid');
        const periods = await tx.orm.public.HomePeriod.where({ homeId: home.id }).all();

        const existing = await tx.orm.public.HomeMember.where({ homeId: home.id, userId }).first();
        if (existing) return toHome(home, RoleSchema.parse(existing.role), periods);

        const status = inviteStatus(invite);
        if (status === 'accepted') throw gone('This invite has already been used');
        if (status === 'revoked') throw gone('This invite was cancelled');
        if (status === 'expired') throw gone('This invite has expired. Ask for a new one.');

        const role = RoleSchema.parse(invite.role);
        await tx.orm.public.HomeMember.create({
          homeId: home.id,
          userId,
          role,
          displayName: input.displayName.trim(),
        });
        await tx.orm.public.HomeInvite.where({ id: invite.id }).update({
          acceptedAt: new Date(),
          acceptedByUserId: userId,
        });
        return toHome(home, role, periods);
      });
    },
  };
}

export type HomesService = ReturnType<typeof createHomesService>;
