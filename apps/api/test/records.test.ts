import {
  ApiErrorSchema,
  ComponentDetailSchema,
  ComponentSchema,
  RoomSchema,
  RoomSummarySchema,
  VendorSchema,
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

/** A new user with a new home, and builders acting as them. */
async function setup() {
  const user = await asNewUser();
  const house = houseApi(app, user.auth);
  const home = await house.home();
  return { ...user, house, home };
}

describe('rooms', () => {
  it('lists rooms with their spending and components', async () => {
    const { auth, house, home } = await setup();
    const kitchen = await house.room(home.id, unique('Kitchen'));
    await house.component(home.id, { name: 'Dishwasher', roomId: kitchen.id });
    await house.project(home.id, {
      roomId: kitchen.id,
      category: 'finishes',
      costCents: '11,600.00',
      completedOn: '2025-10-08',
    });
    await house.project(home.id, {
      roomId: kitchen.id,
      category: 'plumbing',
      costCents: 114000,
      completedOn: '2026-09-03',
    });

    const res = await request(app)
      .get(`/homes/${home.id}/rooms`)
      .set('Authorization', auth)
      .expect(200);
    const room = RoomSummarySchema.array()
      .parse(res.body)
      .find((r) => r.id === kitchen.id);

    expect(room).toEqual({
      ...kitchen,
      projectCount: 2,
      totalCents: 1_274_000,
      lastWorkOn: '2026-09-03',
      spendByCategory: [
        { category: 'finishes', costCents: 1_160_000 },
        { category: 'plumbing', costCents: 114_000 },
      ],
      componentNames: ['Dishwasher'],
      circuits: [],
      componentNotes: [],
      photos: [],
    });
  });

  it('refuses a duplicate name, ignoring case', async () => {
    const { auth, house, home } = await setup();
    const name = unique('Basement');
    await house.room(home.id, name);

    const res = await request(app)
      .post(`/homes/${home.id}/rooms`)
      .set('Authorization', auth)
      .send({ name: name.toUpperCase() })
      .expect(409);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('conflict');
  });

  it('renames and deletes a room, keeping its projects', async () => {
    const { auth, house, home } = await setup();
    const room = await house.room(home.id);
    const project = await house.project(home.id, { roomId: room.id });

    const renamed = await request(app)
      .put(`/homes/${home.id}/rooms/${room.id}`)
      .set('Authorization', auth)
      .send({ name: 'Hall bathroom', floor: 'Upstairs' })
      .expect(200);
    expect(RoomSchema.parse(renamed.body)).toEqual({
      id: room.id,
      name: 'Hall bathroom',
      floor: 'Upstairs',
    });

    await request(app)
      .delete(`/homes/${home.id}/rooms/${room.id}`)
      .set('Authorization', auth)
      .expect(204);
    const kept = await request(app)
      .get(`/homes/${home.id}/projects/${project.id}`)
      .set('Authorization', auth)
      .expect(200);
    expect(kept.body).toMatchObject({ id: project.id, room: null });
  });
});

describe('vendors', () => {
  it('lists vendors with how much they were used', async () => {
    const { auth, house, home } = await setup();
    const vendor = await house.vendor(home.id);
    await house.project(home.id, {
      vendorId: vendor.id,
      costCents: 28500,
      completedOn: '2025-02-01',
    });
    await house.project(home.id, {
      vendorId: vendor.id,
      costCents: 22000,
      completedOn: '2022-01-10',
    });

    const res = await request(app)
      .get(`/homes/${home.id}/vendors`)
      .set('Authorization', auth)
      .expect(200);
    expect(VendorSummarySchema.array().parse(res.body)).toContainEqual({
      ...vendor,
      projectCount: 2,
      totalCents: 50500,
      lastUsedOn: '2025-02-01',
    });
  });

  it('validates contact details', async () => {
    const { auth, home } = await setup();
    const res = await request(app)
      .post(`/homes/${home.id}/vendors`)
      .set('Authorization', auth)
      .send({ name: unique('Volt'), email: 'not-an-email' })
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('validation_error');

    const ok = await request(app)
      .put(`/homes/${home.id}/vendors/${(await setupVendor(auth, home.id)).id}`)
      .set('Authorization', auth)
      .send({ name: unique('Volt'), email: 'office@volt.example', phone: '(555) 014-2290' })
      .expect(200);
    expect(VendorSchema.parse(ok.body)).toMatchObject({
      email: 'office@volt.example',
      phone: '(555) 014-2290',
    });
  });
});

async function setupVendor(auth: string, homeId: number) {
  return houseApi(app, auth).vendor(homeId);
}

describe('components', () => {
  it('creates a component in a room and lists it', async () => {
    const { auth, house, home } = await setup();
    const room = await house.room(home.id, unique('Basement'));

    const component = await house.component(home.id, {
      name: 'Water heater',
      category: 'plumbing',
      roomId: room.id,
      make: 'Rheem',
      installedOn: '2015-03-12',
      expectedLifeYears: '12',
    });
    expect(component).toMatchObject({
      name: 'Water heater',
      room: { id: room.id, name: room.name },
      installedOn: '2015-03-12',
      expectedLifeYears: 12,
      lastWorkOn: null,
      history: [],
    });

    const res = await request(app)
      .get(`/homes/${home.id}/components`)
      .set('Authorization', auth)
      .expect(200);
    expect(ComponentSchema.array().parse(res.body)).toContainEqual(
      ComponentSchema.parse(component),
    );
  });

  it("refuses a room from someone else's home", async () => {
    const { auth, home } = await setup();
    const other = await setup();
    const theirRoom = await other.house.room(other.home.id);

    const res = await request(app)
      .post(`/homes/${home.id}/components`)
      .set('Authorization', auth)
      .send({ name: 'Furnace', category: 'hvac', roomId: theirRoom.id })
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('invalid_reference');
  });

  it('updates and deletes a component', async () => {
    const { auth, house, home } = await setup();
    const component = await house.component(home.id);

    const res = await request(app)
      .put(`/homes/${home.id}/components/${component.id}`)
      .set('Authorization', auth)
      .send({ name: 'Furnace', category: 'hvac', warrantyExpiresOn: '2036-11-14' })
      .expect(200);
    expect(ComponentDetailSchema.parse(res.body)).toMatchObject({
      name: 'Furnace',
      category: 'hvac',
      warrantyExpiresOn: '2036-11-14',
    });

    await request(app)
      .delete(`/homes/${home.id}/components/${component.id}`)
      .set('Authorization', auth)
      .expect(204);
    await request(app)
      .get(`/homes/${home.id}/components/${component.id}`)
      .set('Authorization', auth)
      .expect(404);
  });
});
