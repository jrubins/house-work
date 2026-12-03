import type { Db } from '@app/db';
import type { Vendor, VendorInput, VendorSummary } from '@app/shared';
import { conflict, notFound } from '../../lib/http-error.ts';
import { keepFrom } from '../../lib/names.ts';
import type { RequireAccess } from '../homes/access.ts';

type VendorRow = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  notes: string | null;
  contacts: {
    id: number;
    name: string;
    role: string | null;
    phone: string | null;
    email: string | null;
    notes: string | null;
  }[];
};

const toVendor = (row: VendorRow): Vendor => ({
  id: row.id,
  name: row.name,
  phone: row.phone,
  email: row.email,
  website: row.website,
  notes: row.notes,
  contacts: row.contacts.map(({ id, name, role, phone, email, notes }) => ({
    id,
    name,
    role,
    phone,
    email,
    notes,
  })),
});

/** Vendors: the companies and people who did the work. */
export function createVendorsService(db: Db, requireAccess: RequireAccess) {
  const vendorsOf = (homeId: number) =>
    db.orm.public.Vendor.where({ homeId }).include('contacts', (contacts) =>
      contacts.orderBy([(c) => c.position.asc(), (c) => c.id.asc()]),
    );

  /** The vendor with its contacts, after a write. */
  async function load(homeId: number, id: number): Promise<Vendor> {
    const row = await vendorsOf(homeId).where({ id }).first();
    if (!row) throw notFound(`Vendor ${id} not found`);
    return toVendor(row);
  }

  type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

  /** Saves the contact list in place, so contacts keep their ids (see writeTenants). */
  async function writeContacts(tx: Tx, vendorId: number, input: VendorInput): Promise<void> {
    const existing = await tx.orm.public.VendorContact.where({ vendorId }).all();
    const kept = new Set<number>();
    for (const [position, { id, ...contact }] of input.contacts.entries()) {
      const match = keepFrom(existing, kept, id, contact.name);
      if (match) {
        kept.add(match.id);
        await tx.orm.public.VendorContact.where({ id: match.id }).update({ position, ...contact });
      } else {
        await tx.orm.public.VendorContact.create({ vendorId, position, ...contact });
      }
    }
    const gone = existing.filter((c) => !kept.has(c.id)).map((c) => c.id);
    if (gone.length > 0) await tx.orm.public.VendorContact.where((c) => c.id.in(gone)).deleteAll();
  }

  const fields = (input: VendorInput) => ({
    name: input.name,
    phone: input.phone,
    email: input.email,
    website: input.website,
    notes: input.notes,
  });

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
        vendorsOf(homeId)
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
      const id = await db.transaction(async (tx) => {
        const row = await tx.orm.public.Vendor.create({ homeId, ...fields(input) });
        await writeContacts(tx, row.id, input);
        return row.id;
      });
      return load(homeId, id);
    },

    async update(userId: string, homeId: number, id: number, input: VendorInput): Promise<Vendor> {
      await requireAccess(userId, homeId, 'edit');
      await checkNameFree(homeId, input.name, id);
      await db.transaction(async (tx) => {
        const row = await tx.orm.public.Vendor.where({ homeId, id }).update(fields(input));
        if (!row) throw notFound(`Vendor ${id} not found`);
        await writeContacts(tx, id, input);
      });
      return load(homeId, id);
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
