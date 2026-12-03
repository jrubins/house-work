import { ChecklistSchema, ComponentDetailSchema, type Checklist } from '@app/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { asNewUser, createTestApp } from './helpers.ts';
import { houseApi } from './house.ts';

const { app, db } = createTestApp();

afterAll(async () => {
  await db.close();
});

async function setup() {
  const user = await asNewUser();
  const house = houseApi(app, user.auth);
  const home = await house.home();
  const get = async () =>
    ChecklistSchema.parse(
      (
        await request(app)
          .get(`/homes/${home.id}/checklist`)
          .set('Authorization', user.auth)
          .expect(200)
      ).body,
    );
  return { ...user, house, home, get };
}

const find = (list: Checklist, key: string) => list.items.find((i) => i.key === key);

describe('home checklist', () => {
  it('starts unanswered, and counts components already added by their names', async () => {
    const { house, home, get } = await setup();
    const basement = await house.room(home.id, 'Basement');
    const furnace = await house.component(home.id, {
      name: 'Furnace – 2nd floor',
      category: 'hvac',
    });
    await house.component(home.id, { name: 'Backup sump pump', roomId: basement.id });

    const checklist = await get();
    expect(checklist.total).toBeGreaterThan(40);
    expect(checklist.answered).toBe(2);
    expect(find(checklist, 'furnace')).toMatchObject({
      status: 'have',
      components: [{ id: furnace.id, name: 'Furnace – 2nd floor', room: null }],
    });
    expect(find(checklist, 'backup_sump_pump')).toMatchObject({ status: 'have' });
    expect(find(checklist, 'sump_pump')).toMatchObject({ status: 'unanswered' });
  });

  it("records what the home doesn't have, and can clear it", async () => {
    const { auth, home, get } = await setup();
    const put = (key: string, has: false | null) =>
      request(app)
        .put(`/homes/${home.id}/checklist/${key}`)
        .set('Authorization', auth)
        .send({ has })
        .expect(200);

    await put('boiler', false);
    expect(find(await get(), 'boiler')).toMatchObject({ status: 'missing', components: [] });
    await put('boiler', null);
    expect(find(await get(), 'boiler')?.status).toBe('unanswered');

    await request(app)
      .put(`/homes/${home.id}/checklist/not_a_thing`)
      .set('Authorization', auth)
      .send({ has: false })
      .expect(400);
  });

  it('adds a component from the checklist with its typical life', async () => {
    const { auth, home, get } = await setup();
    const res = await request(app)
      .post(`/homes/${home.id}/components`)
      .set('Authorization', auth)
      .send({ name: 'Heat pump', category: 'hvac', catalogKey: 'heat_pump', expectedLifeYears: 15 })
      .expect(201);
    const heatPump = ComponentDetailSchema.parse(res.body);
    expect(heatPump.catalogKey).toBe('heat_pump');
    expect(find(await get(), 'heat_pump')?.components.map((c) => c.id)).toEqual([heatPump.id]);

    await request(app)
      .post(`/homes/${home.id}/components`)
      .set('Authorization', auth)
      .send({ name: 'Thing', category: 'other', catalogKey: 'nope' })
      .expect(400);
  });

  it('is private to the home', async () => {
    const { home } = await setup();
    const stranger = await asNewUser();
    await request(app)
      .get(`/homes/${home.id}/checklist`)
      .set('Authorization', stranger.auth)
      .expect(404);
  });
});
