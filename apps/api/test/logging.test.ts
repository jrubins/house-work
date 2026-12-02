import {
  ApiErrorSchema,
  ComponentDetailSchema,
  ComponentSchema,
  FindResultSchema,
  ProjectDetailSchema,
  ProjectSummarySchema,
  RoomSchema,
  RoomSummarySchema,
  VendorSummarySchema,
} from '@app/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { asNewUser, createTestApp, unique } from './helpers.ts';
import { houseApi } from './house.ts';

const { app, db } = createTestApp();

afterAll(async () => {
  await db.close();
});

async function setup() {
  const user = await asNewUser();
  const house = houseApi(app, user.auth);
  const home = await house.home();
  return { ...user, house, home };
}

const get = async (auth: string, path: string) =>
  (await request(app).get(path).set('Authorization', auth).expect(200)).body as unknown;

describe('logging work in one step', () => {
  it('matches the room, vendor and components by name, or creates them', async () => {
    const { auth, house, home } = await setup();
    const vendor = await house.vendor(home.id, 'Brightline Plumbing');
    const basement = await house.room(home.id, 'Basement');
    const pump = await house.component(home.id, { name: 'Sump pump', roomId: basement.id });

    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'Sump pump and backup replaced',
        category: 'plumbing',
        completedOn: '2025-05-17',
        roomName: 'basement',
        vendorName: 'Brightline Plumbing, LLC',
        newComponents: [
          { name: 'SUMP PUMP', action: 'replaced', model: 'Zoeller M53' },
          {
            name: 'Backup sump pump',
            action: 'installed',
            location: 'Utility closet',
            make: 'Basement Watchdog',
          },
        ],
      })
      .expect(201);
    const project = ProjectDetailSchema.parse(res.body);

    expect(project.room).toEqual({ id: basement.id, name: 'Basement' });
    expect(project.vendor).toEqual({ id: vendor.id, name: vendor.name });
    expect(project.components.map((c) => [c.name, c.action])).toEqual([
      ['Sump pump', 'replaced'],
      ['Backup sump pump', 'installed'],
    ]);
    expect(project.components[0]?.id).toBe(pump.id);

    // The new component got the room and the details given; nothing was duplicated.
    const components = ComponentSchema.array().parse(
      await get(auth, `/homes/${home.id}/components`),
    );
    expect(components.filter((c) => c.name.toLowerCase() === 'sump pump')).toHaveLength(1);
    expect(components.find((c) => c.name === 'Backup sump pump')).toMatchObject({
      room: { id: basement.id },
      location: 'Utility closet',
      make: 'Basement Watchdog',
      category: 'plumbing',
    });
  });

  it('leaves nothing behind when the log is refused', async () => {
    const { auth, home } = await setup();
    const roomName = unique('Laundry');
    const vendorName = unique('Abt');

    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'Washer and dryer',
        category: 'appliances',
        completedOn: '2025-03-01',
        roomName,
        vendorName,
        newComponents: [
          { name: 'Washer', action: 'replaced' },
          { name: 'washer', action: 'removed' },
        ],
      })
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('invalid_reference');

    const rooms = RoomSummarySchema.array().parse(await get(auth, `/homes/${home.id}/rooms`));
    const vendors = VendorSummarySchema.array().parse(await get(auth, `/homes/${home.id}/vendors`));
    expect(rooms.map((r) => r.name)).not.toContain(roomName);
    expect(vendors.map((v) => v.name)).not.toContain(vendorName);
  });

  it('records the invoice date, an approximate date and the new actions', async () => {
    const { house, home } = await setup();
    const fridge = await house.component(home.id, { name: 'Old fridge' });

    const project = await house.project(home.id, {
      completedOn: '2024-06-01',
      dateApproximate: true,
      invoiceDate: '2024-05-20',
      components: [{ componentId: fridge.id, action: 'moved' }],
    });

    expect(project).toMatchObject({
      completedOn: '2024-06-01',
      dateApproximate: true,
      invoiceDate: '2024-05-20',
      components: [{ id: fridge.id, action: 'moved' }],
    });
  });
});

describe('duplicate invoices', () => {
  it('refuses the same vendor’s invoice number twice, unless allowed', async () => {
    const { auth, house, home } = await setup();
    const vendor = await house.vendor(home.id);
    const other = await house.vendor(home.id);
    const first = await house.project(home.id, { vendorId: vendor.id, invoiceNumber: '#621' });

    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'Same invoice again',
        category: 'plumbing',
        completedOn: '2025-05-17',
        vendorId: vendor.id,
        invoiceNumber: '621',
      })
      .expect(409);
    expect(ApiErrorSchema.parse(res.body).error.message).toContain(`project ${first.id}`);

    // Another vendor's #621 is a different invoice; and a deliberate duplicate is allowed.
    await house.project(home.id, { vendorId: other.id, invoiceNumber: '621' });
    await house.project(home.id, {
      vendorId: vendor.id,
      invoiceNumber: '621',
      allowDuplicate: true,
    });
  });

  it('finds projects by invoice number', async () => {
    const { auth, house, home } = await setup();
    const invoice = unique('INV').replace(/\s/g, '');
    const project = await house.project(home.id, { invoiceNumber: invoice });
    await house.project(home.id, { invoiceNumber: unique('OTHER').replace(/\s/g, '') });

    const found = ProjectSummarySchema.array().parse(
      await get(
        auth,
        `/homes/${home.id}/projects?invoiceNumber=${encodeURIComponent(`#${invoice}`)}`,
      ),
    );
    expect(found.map((p) => p.id)).toEqual([project.id]);
  });
});

describe('rooms in bulk and finding by name', () => {
  it('adds several rooms at once, or none if a name is taken', async () => {
    const { auth, house, home } = await setup();
    await house.room(home.id, 'Kitchen');

    const res = await request(app)
      .post(`/homes/${home.id}/rooms/batch`)
      .set('Authorization', auth)
      .send({ rooms: [{ name: 'Garage' }, { name: 'Attic', floor: 'Top' }] })
      .expect(201);
    expect(
      RoomSchema.array()
        .parse(res.body)
        .map((r) => r.name),
    ).toEqual(['Garage', 'Attic']);

    await request(app)
      .post(`/homes/${home.id}/rooms/batch`)
      .set('Authorization', auth)
      .send({ rooms: [{ name: 'Porch' }, { name: 'kitchen' }] })
      .expect(409);
    const rooms = RoomSummarySchema.array().parse(await get(auth, `/homes/${home.id}/rooms`));
    expect(rooms.map((r) => r.name)).not.toContain('Porch');
  });

  it('finds vendors and components by roughly their name', async () => {
    const { auth, house, home } = await setup();
    const vendor = await house.vendor(home.id, 'Etruscan Plumbing & Heating');
    const furnace = await house.component(home.id, { name: 'Furnace – 2nd Floor' });

    const vendors = FindResultSchema.parse(
      await get(
        auth,
        `/homes/${home.id}/find?kind=vendor&name=Etruscan%20Plumbing%20and%20Heating%20LLC`,
      ),
    );
    expect(vendors.matches).toEqual([{ id: vendor.id, name: vendor.name, match: 'exact' }]);

    const components = FindResultSchema.parse(
      await get(auth, `/homes/${home.id}/find?kind=component&name=furnace`),
    );
    expect(components.matches).toEqual([{ id: furnace.id, name: furnace.name, match: 'close' }]);
  });
});

describe('component location', () => {
  it('is stored and updated with the component', async () => {
    const { auth, house, home } = await setup();
    const furnace = await house.component(home.id, { location: 'Main bedroom closet' });
    expect(furnace.location).toBe('Main bedroom closet');

    const res = await request(app)
      .put(`/homes/${home.id}/components/${furnace.id}`)
      .set('Authorization', auth)
      .send({ name: furnace.name, category: 'hvac', location: 'Basement utility closet' })
      .expect(200);
    expect(ComponentDetailSchema.parse(res.body).location).toBe('Basement utility closet');
  });
});
