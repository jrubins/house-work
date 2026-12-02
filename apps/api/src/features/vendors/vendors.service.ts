import type { Db } from '@app/db';
import type { Vendor, VendorInput, VendorSummary } from '@app/shared';
import { conflict, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';

type VendorRow = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  notes: string | null;
};

const toVendor = (row: VendorRow): Vendor => ({
  id: row.id,
  name: row.name,
  phone: row.phone,
  email: row.email,
  website: row.website,
  notes: row.notes,
});

/** Vendors: the companies and people who did the work. */
export function createVendorsService(db: Db, requireAccess: RequireAccess) {
  async function checkNameFree(homeId: number, name: string, exceptId?: number): Promise<void> {
    const same = await db.orm.public.Vendor.where({ homeId })
      .where((v) => v.name.ilike(name.replace(/[\\%_]/g, '\\$&')))
      .select('id')
      .all();
    if (same.some((vendor) => vendor.id !== exceptId)) {
      throw conflict(`There's already a vendor called “${name}”`);
    }
  }

  return {
    /** Every vendor with how often they've been used, sorted by name. */
    async list(userId: string, homeId: number): Promise<VendorSummary[]> {
      await requireAccess(userId, homeId, 'view');
      const [vendors, projects] = await Promise.all([
        db.orm.public.Vendor.where({ homeId })
          .orderBy([(v) => v.name.asc(), (v) => v.id.asc()])
          .limit(1000)
          .all(),
        db.orm.public.Project.where({ homeId })
          .where((p) => p.vendorId.isNotNull())
          .select('vendorId', 'costCents', 'completedOn')
          .all(),
      ]);
      return vendors.map((vendor) => {
        const work = projects.filter((p) => p.vendorId === vendor.id);
        return {
          ...toVendor(vendor),
          projectCount: work.length,
          totalCents: work.reduce((sum, p) => sum + (p.costCents ?? 0), 0),
          lastUsedOn:
            work
              .map((p) => p.completedOn)
              .toSorted()
              .at(-1) ?? null,
        };
      });
    },

    async create(userId: string, homeId: number, input: VendorInput): Promise<Vendor> {
      await requireAccess(userId, homeId, 'edit');
      await checkNameFree(homeId, input.name);
      return toVendor(await db.orm.public.Vendor.create({ homeId, ...input }));
    },

    async update(userId: string, homeId: number, id: number, input: VendorInput): Promise<Vendor> {
      await requireAccess(userId, homeId, 'edit');
      await checkNameFree(homeId, input.name, id);
      const row = await db.orm.public.Vendor.where({ homeId, id }).update(input);
      if (!row) throw notFound(`Vendor ${id} not found`);
      return toVendor(row);
    },

    /** Deletes the vendor; their projects stay, without a vendor. */
    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.Vendor.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Vendor ${id} not found`);
    },
  };
}

export type VendorsService = ReturnType<typeof createVendorsService>;
