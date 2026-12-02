import {
  ApiErrorSchema,
  ComponentDetailSchema,
  ProjectDetailSchema,
  TodosSchema,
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

async function getComponent(auth: string, homeId: number, id: number) {
  const res = await request(app)
    .get(`/homes/${homeId}/components/${id}`)
    .set('Authorization', auth)
    .expect(200);
  return ComponentDetailSchema.parse(res.body);
}

describe('component units', () => {
  it('archives the outgoing unit when a logged job replaces it', async () => {
    const { auth, house, home } = await setup();
    const name = unique('Furnace');
    const furnace = await house.component(home.id, {
      name,
      category: 'hvac',
      make: 'Lennox',
      model: 'ML180',
      serialNumber: 'L-1',
      installedOn: '2009-04-01',
    });
    const tuneUp = await house.project(home.id, {
      completedOn: '2025-10-14',
      components: [{ componentId: furnace.id, action: 'serviced' }],
    });

    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'New furnace',
        category: 'hvac',
        completedOn: '2025-12-04',
        newComponents: [{ name, action: 'replaced', make: 'Goodman', model: 'GR9S80' }],
      })
      .expect(201);
    const replacement = ProjectDetailSchema.parse(res.body);

    const after = await getComponent(auth, home.id, furnace.id);
    expect(after).toMatchObject({
      make: 'Goodman',
      model: 'GR9S80',
      serialNumber: null,
      installedOn: '2025-12-04',
    });
    expect(after.previousUnits).toMatchObject([
      {
        make: 'Lennox',
        model: 'ML180',
        serialNumber: 'L-1',
        installedOn: '2009-04-01',
        removedOn: '2025-12-04',
      },
    ]);
    const oldUnit = after.previousUnits[0]?.id;
    expect(after.history.find((w) => w.projectId === tuneUp.id)?.unitId).toBe(oldUnit);
    expect(after.history.find((w) => w.projectId === replacement.id)?.unitId).toBeNull();
  });

  it('asks for the new model number after a replacement by id', async () => {
    const { auth, house, home } = await setup();
    const heater = await house.component(home.id, {
      name: unique('Water heater'),
      model: 'XE50',
      installedOn: '2015-03-12',
    });
    await house.project(home.id, {
      completedOn: '2026-01-10',
      noInvoice: true,
      components: [{ componentId: heater.id, action: 'replaced' }],
    });

    const todos = TodosSchema.parse(
      (await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth)).body,
    );
    expect(todos.componentsWithoutModel.map((c) => c.id)).toContain(heater.id);
    const after = await getComponent(auth, home.id, heater.id);
    expect(after.previousUnits.map((u) => u.model)).toEqual(['XE50']);
  });

  it('leaves the current unit alone when an older replacement is logged late', async () => {
    const { auth, house, home } = await setup();
    const heater = await house.component(home.id, {
      name: unique('Water heater'),
      model: 'Rheem 50',
      installedOn: '2015-03-12',
    });
    const old = await house.project(home.id, {
      completedOn: '2004-06-01',
      components: [{ componentId: heater.id, action: 'replaced' }],
    });

    const after = await getComponent(auth, home.id, heater.id);
    expect(after).toMatchObject({ model: 'Rheem 50', installedOn: '2015-03-12' });
    expect(after.previousUnits).toEqual([]);
    expect(after.history.find((w) => w.projectId === old.id)?.unitId).toBeNull();
  });

  it('records a replacement unit directly', async () => {
    const { auth, house, home } = await setup();
    const fridge = await house.component(home.id, { name: unique('Fridge'), make: 'GE' });

    const res = await request(app)
      .post(`/homes/${home.id}/components/${fridge.id}/replace`)
      .set('Authorization', auth)
      .send({ replacedOn: '2026-06-01', make: 'Bosch', model: 'B36CT80SNS' })
      .expect(200);
    const after = ComponentDetailSchema.parse(res.body);
    expect(after).toMatchObject({ make: 'Bosch', installedOn: '2026-06-01' });
    expect(after.previousUnits).toMatchObject([{ make: 'GE', installedOn: null }]);

    const early = await request(app)
      .post(`/homes/${home.id}/components/${fridge.id}/replace`)
      .set('Authorization', auth)
      .send({ replacedOn: '2026-05-01' })
      .expect(400);
    expect(ApiErrorSchema.parse(early.body).error.code).toBe('validation_error');
  });

  it("can't replace a unit outside the home", async () => {
    const { house, home } = await setup();
    const fridge = await house.component(home.id, { name: unique('Fridge') });
    const stranger = await asNewUser();

    await request(app)
      .post(`/homes/${home.id}/components/${fridge.id}/replace`)
      .set('Authorization', stranger.auth)
      .send({ replacedOn: '2026-06-01' })
      .expect(404);
  });
});
