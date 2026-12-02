import type { Db } from '@app/db';
import { matchName } from '../../lib/names.ts';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** The id of the home's vendor with this name (ignoring "LLC" and the like), or a new one. */
export async function findOrCreateVendor(tx: Tx, homeId: number, name: string): Promise<number> {
  const vendors = await tx.orm.public.Vendor.where({ homeId }).select('id', 'name').all();
  const match = vendors.find((vendor) => matchName(name, vendor.name) === 'exact');
  if (match) return match.id;
  const created = await tx.orm.public.Vendor.create({
    homeId,
    name: name.trim(),
    phone: null,
    email: null,
    website: null,
    notes: null,
  });
  return created.id;
}
