import {
  CircuitSchema,
  ComponentDetailSchema,
  PanelDirectorySchema,
  RoomSummarySchema,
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
  const panel = await house.component(home.id, {
    name: unique('Main panel'),
    category: 'electrical',
    catalogKey: 'electrical_panel',
  });
  return { ...user, house, home, panel };
}

describe('circuit directories', () => {
  it('lists a panel’s breakers in slot order with what they power', async () => {
    const { auth, house, home, panel } = await setup();
    const kitchen = await house.room(home.id, unique('Kitchen'));
    const dryer = await house.component(home.id, { name: unique('Dryer'), category: 'appliances' });

    const res = await request(app)
      .post(`/homes/${home.id}/components/${panel.id}/circuits`)
      .set('Authorization', auth)
      .send({
        circuits: [
          {
            slot: 7,
            label: 'Kitchen counter',
            amps: 20,
            breakerType: 'gfci',
            roomIds: [kitchen.id],
          },
          { slot: 2, poles: 2, label: 'Dryer', amps: 30, componentIds: [dryer.id] },
          { slot: 14, tandem: 'B', label: 'Porch light', amps: 15 },
          { slot: 14, tandem: 'A', label: 'Hall light', amps: 15, testedOn: '2026-12-01' },
        ],
      })
      .expect(201);
    const directory = PanelDirectorySchema.parse(res.body);

    expect(directory.panel.id).toBe(panel.id);
    expect(directory.fedBy).toBeNull();
    expect(directory.untested).toBe(3);
    expect(directory.circuits.map((c) => [c.position, c.label, c.volts])).toEqual([
      ['2/4', 'Dryer', 240],
      ['7', 'Kitchen counter', 120],
      ['14A', 'Hall light', 120],
      ['14B', 'Porch light', 120],
    ]);
    expect(directory.circuits[1]).toMatchObject({
      breakerType: 'gfci',
      rooms: [{ id: kitchen.id, name: kitchen.name }],
    });

    // The dryer shows its breaker, the kitchen lists its circuit.
    const detail = ComponentDetailSchema.parse(
      (
        await request(app)
          .get(`/homes/${home.id}/components/${dryer.id}`)
          .set('Authorization', auth)
          .expect(200)
      ).body,
    );
    expect(detail.poweredBy).toEqual([
      expect.objectContaining({
        panel: { id: panel.id, name: panel.name },
        position: '2/4',
        amps: 30,
      }),
    ]);
    const rooms = RoomSummarySchema.array().parse(
      (await request(app).get(`/homes/${home.id}/rooms`).set('Authorization', auth).expect(200))
        .body,
    );
    expect(rooms.find((r) => r.id === kitchen.id)?.circuits.map((c) => c.position)).toEqual(['7']);
  });

  it('refuses breakers that overlap, adding none of them', async () => {
    const { auth, home, panel } = await setup();
    const add = (circuits: object[]) =>
      request(app)
        .post(`/homes/${home.id}/components/${panel.id}/circuits`)
        .set('Authorization', auth)
        .send({ circuits });
    await add([{ slot: 1, poles: 2, label: 'Range' }]).expect(201);

    const res = await add([
      { slot: 2, label: 'Fine' },
      { slot: 3, label: 'Clashes with the range' },
    ]).expect(409);
    expect(res.text).toContain('1/3');

    const directory = PanelDirectorySchema.parse(
      (
        await request(app)
          .get(`/homes/${home.id}/components/${panel.id}/circuits`)
          .set('Authorization', auth)
          .expect(200)
      ).body,
    );
    expect(directory.circuits.map((c) => c.label)).toEqual(['Range']);
  });

  it('only gives panels a directory', async () => {
    const { auth, house, home } = await setup();
    const heater = await house.component(home.id, { name: unique('Water heater') });
    await request(app)
      .post(`/homes/${home.id}/components/${heater.id}/circuits`)
      .set('Authorization', auth)
      .send({ circuits: [{ slot: 1, label: 'x' }] })
      .expect(400);
  });

  it('shows the breaker that feeds a subpanel', async () => {
    const { auth, house, home, panel } = await setup();
    const sub = await house.component(home.id, {
      name: unique('Garage subpanel'),
      category: 'electrical',
    });
    await request(app)
      .post(`/homes/${home.id}/components/${panel.id}/circuits`)
      .set('Authorization', auth)
      .send({
        circuits: [{ slot: 20, poles: 2, amps: 60, label: 'Garage', componentIds: [sub.id] }],
      })
      .expect(201);

    const res = await request(app)
      .get(`/homes/${home.id}/components/${sub.id}/circuits`)
      .set('Authorization', auth)
      .expect(200);
    expect(PanelDirectorySchema.parse(res.body).fedBy).toMatchObject({
      panel: { id: panel.id },
      position: '20/22',
      amps: 60,
    });
  });

  it('updates, finds and removes breakers', async () => {
    const { auth, house, home, panel } = await setup();
    const garage = await house.room(home.id, unique('Garage'));
    const added = PanelDirectorySchema.parse(
      (
        await request(app)
          .post(`/homes/${home.id}/components/${panel.id}/circuits`)
          .set('Authorization', auth)
          .send({ circuits: [{ slot: 9, label: 'Garage outlets' }] })
          .expect(201)
      ).body,
    );
    const [circuit] = added.circuits;
    if (!circuit) throw new Error('No breaker');

    const updated = CircuitSchema.parse(
      (
        await request(app)
          .put(`/homes/${home.id}/circuits/${circuit.id}`)
          .set('Authorization', auth)
          .send({
            slot: 9,
            label: 'Garage outlets and freezer',
            amps: 20,
            testedOn: '2026-12-02',
            roomIds: [garage.id],
          })
          .expect(200)
      ).body,
    );
    expect(updated).toMatchObject({ amps: 20, testedOn: '2026-12-02' });

    const found = CircuitSchema.array().parse(
      (
        await request(app)
          .get(`/homes/${home.id}/circuits?q=freezer`)
          .set('Authorization', auth)
          .expect(200)
      ).body,
    );
    expect(found.map((c) => c.id)).toEqual([circuit.id]);
    const byRoom = CircuitSchema.array().parse(
      (
        await request(app)
          .get(`/homes/${home.id}/circuits?roomId=${garage.id}`)
          .set('Authorization', auth)
          .expect(200)
      ).body,
    );
    expect(byRoom.map((c) => c.id)).toEqual([circuit.id]);

    await request(app)
      .delete(`/homes/${home.id}/circuits/${circuit.id}`)
      .set('Authorization', auth)
      .expect(204);
    await request(app)
      .delete(`/homes/${home.id}/circuits/${circuit.id}`)
      .set('Authorization', auth)
      .expect(404);
  });

  it('keeps breakers to the home', async () => {
    const { home, panel } = await setup();
    const other = await asNewUser();
    await request(app)
      .get(`/homes/${home.id}/components/${panel.id}/circuits`)
      .set('Authorization', other.auth)
      .expect(404);

    // A room from another home can't be linked.
    const otherHouse = houseApi(app, other.auth);
    const otherHome = await otherHouse.home();
    const otherRoom = await otherHouse.room(otherHome.id);
    const { auth, home: mine, panel: myPanel } = await setup();
    await request(app)
      .post(`/homes/${mine.id}/components/${myPanel.id}/circuits`)
      .set('Authorization', auth)
      .send({ circuits: [{ slot: 1, label: 'x', roomIds: [otherRoom.id] }] })
      .expect(400);
  });

  it('lists panels without a directory and untested breakers as to-dos', async () => {
    const { auth, house, home, panel } = await setup();
    const sub = await house.component(home.id, {
      name: unique('Subpanel'),
      category: 'electrical',
    });
    await request(app)
      .post(`/homes/${home.id}/components/${panel.id}/circuits`)
      .set('Authorization', auth)
      .send({
        circuits: [
          { slot: 1, label: 'Lights' },
          { slot: 2, label: 'Fridge', testedOn: '2026-12-01' },
        ],
      })
      .expect(201);

    const todos = TodosSchema.parse(
      (await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth).expect(200))
        .body,
    );
    expect(todos.panelsWithoutDirectory).toContainEqual({
      panel: { id: sub.id, name: sub.name },
      circuits: 0,
      untested: 0,
    });
    expect(todos.panelsWithUntestedCircuits).toContainEqual({
      panel: { id: panel.id, name: panel.name },
      circuits: 2,
      untested: 1,
    });
  });
});
