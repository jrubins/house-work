import type { Db } from '@app/db';
import type { FindQuery, FindResult } from '@app/shared';
import { findByName } from '../../lib/names.ts';
import type { RequireAccess } from '../homes/access.ts';

/**
 * Looks a room, vendor or component up by roughly its name ("Brightline Plumbing LLC" finds
 * "Brightline Plumbing"), so Claude can match an invoice to existing records without listing
 * everything first.
 */
export function createFindService(db: Db, requireAccess: RequireAccess) {
  return {
    async find(userId: string, homeId: number, query: FindQuery): Promise<FindResult> {
      await requireAccess(userId, homeId, 'view');
      const records =
        query.kind === 'room'
          ? await db.orm.public.Room.where({ homeId }).select('id', 'name').all()
          : query.kind === 'vendor'
            ? await db.orm.public.Vendor.where({ homeId }).select('id', 'name').all()
            : await db.orm.public.Component.where({ homeId }).select('id', 'name').all();
      return {
        matches: findByName(query.name, records)
          .slice(0, 10)
          .map(({ id, name, match }) => ({ id, name, match })),
      };
    },
  };
}

export type FindService = ReturnType<typeof createFindService>;
