import { AddComponentPhotosResultSchema, ComponentDetailSchema, TodosSchema } from '@app/shared';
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

const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`;

describe('component photos', () => {
  it('attaches photos, nameplate first, filling in what the nameplate says', async () => {
    const { auth, house, home } = await setup();
    const heater = await house.component(home.id, { name: unique('Water heater') });

    const res = await request(app)
      .post(`/homes/${home.id}/components/${heater.id}/photos`)
      .set('Authorization', auth)
      .send({
        photos: [
          { kind: 'overview', url: drive('o1'), caption: 'From the stairs' },
          { kind: 'nameplate', url: drive('n1'), takenOn: '2026-11-30' },
        ],
        nameplate: {
          make: 'Rheem',
          model: 'XG50T06EC36U1',
          serialNumber: 'Q081512345',
          manufacturedOn: '2015-08-01',
        },
      })
      .expect(201);
    const after = ComponentDetailSchema.parse(res.body);

    expect(after).toMatchObject({
      make: 'Rheem',
      model: 'XG50T06EC36U1',
      serialNumber: 'Q081512345',
      manufacturedOn: '2015-08-01',
    });
    expect(after.photos.map((p) => [p.kind, p.url])).toEqual([
      ['nameplate', drive('n1')],
      ['overview', drive('o1')],
    ]);

    // Adding the same link again, and a nameplate read with gaps, changes nothing else.
    const again = await request(app)
      .post(`/homes/${home.id}/components/${heater.id}/photos`)
      .set('Authorization', auth)
      .send({ photos: [{ url: drive('o1') }], nameplate: { model: null, make: null } })
      .expect(201);
    expect(ComponentDetailSchema.parse(again.body)).toMatchObject({
      make: 'Rheem',
      photos: [{ kind: 'nameplate' }, { kind: 'overview' }],
    });
  });

  it('reports and keeps a value the nameplate replaced', async () => {
    const { auth, house, home } = await setup();
    const dryer = await house.component(home.id, {
      name: unique('Dryer'),
      model: 'DLGX4001WH (7.4 cu ft gas, steam, sensor dry)',
      make: 'LG',
      notes: 'Bought at Abt',
    });

    const res = await request(app)
      .post(`/homes/${home.id}/components/${dryer.id}/photos`)
      .set('Authorization', auth)
      .send({
        photos: [{ kind: 'nameplate', url: drive('dryer') }],
        nameplate: { make: 'LG', model: 'DLGX4001W', serialNumber: '412KWDK00123' },
      })
      .expect(201);
    const after = AddComponentPhotosResultSchema.parse(res.body);

    expect(after).toMatchObject({ model: 'DLGX4001W', serialNumber: '412KWDK00123' });
    // The make didn't change and the serial number was empty: only the model is reported.
    expect(after.replaced).toEqual([
      {
        field: 'model',
        previous: 'DLGX4001WH (7.4 cu ft gas, steam, sensor dry)',
        value: 'DLGX4001W',
      },
    ]);
    expect(after.notes).toMatch(
      /^Bought at Abt\nModel was “DLGX4001WH \(7\.4 cu ft gas, steam, sensor dry\)” before the nameplate photo of \d{4}-\d{2}-\d{2}\.$/,
    );
  });

  it('suggests a nameplate photo for major equipment that has none', async () => {
    const { auth, house, home } = await setup();
    const furnace = await house.component(home.id, { name: 'Furnace', category: 'hvac' });
    const fence = await house.component(home.id, { name: 'Fence', category: 'roof_exterior' });
    const todos = async () =>
      TodosSchema.parse(
        (await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth)).body,
      ).componentsWithoutNameplate.map((c) => c.id);

    expect(await todos()).toContain(furnace.id);
    expect(await todos()).not.toContain(fence.id);

    await request(app)
      .post(`/homes/${home.id}/components/${furnace.id}/photos`)
      .set('Authorization', auth)
      .send({ photos: [{ kind: 'nameplate', url: drive('f1') }] })
      .expect(201);
    expect(await todos()).not.toContain(furnace.id);
  });

  it('keeps photos with the old unit when the component is replaced', async () => {
    const { auth, house, home } = await setup();
    const pump = await house.component(home.id, { name: unique('Sump pump') });
    await request(app)
      .post(`/homes/${home.id}/components/${pump.id}/photos`)
      .set('Authorization', auth)
      .send({ photos: [{ kind: 'nameplate', url: drive('old') }] })
      .expect(201);

    const res = await request(app)
      .post(`/homes/${home.id}/components/${pump.id}/replace`)
      .set('Authorization', auth)
      .send({ replacedOn: '2026-10-01', make: 'Zoeller' })
      .expect(200);
    const after = ComponentDetailSchema.parse(res.body);

    expect(after.photos).toEqual([]);
    expect(after.previousUnits).toMatchObject([
      { removedOn: '2026-10-01', photos: [{ kind: 'nameplate', url: drive('old') }] },
    ]);
  });

  it('removes a photo, and keeps photos inside the home', async () => {
    const { auth, house, home } = await setup();
    const panel = await house.component(home.id, { name: 'Electrical panel' });
    const added = ComponentDetailSchema.parse(
      (
        await request(app)
          .post(`/homes/${home.id}/components/${panel.id}/photos`)
          .set('Authorization', auth)
          .send({ photos: [{ kind: 'issue', url: drive('rust') }] })
      ).body,
    );
    const photo = added.photos[0];

    const stranger = await asNewUser();
    await request(app)
      .delete(`/homes/${home.id}/components/${panel.id}/photos/${photo?.id}`)
      .set('Authorization', stranger.auth)
      .expect(404);
    await request(app)
      .delete(`/homes/${home.id}/components/${panel.id}/photos/${photo?.id}`)
      .set('Authorization', auth)
      .expect(204);
  });
});
