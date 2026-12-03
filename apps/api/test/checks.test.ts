import { ComponentCheckSchema, ComponentDetailSchema } from '@app/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { asNewUser, createTestApp, unique } from './helpers.ts';
import { houseApi } from './house.ts';

const { app, db } = createTestApp();

afterAll(async () => {
  await db.close();
});

describe('component checks and condition', () => {
  it('adds, resolves and removes things to check', async () => {
    const { auth } = await asNewUser();
    const house = houseApi(app, auth);
    const home = await house.home();
    const outlet = await house.component(home.id, {
      name: unique('Kitchen GFCI'),
      category: 'electrical',
    });
    const base = `/homes/${home.id}/components/${outlet.id}/checks`;

    const added = ComponentDetailSchema.parse(
      (
        await request(app)
          .post(base)
          .set('Authorization', auth)
          .send({ checks: [{ text: 'Test the GFCI' }, { text: 'Which outlets does it protect?' }] })
          .expect(201)
      ).body,
    );
    expect(added.checks.map((c) => c.text)).toEqual([
      'Test the GFCI',
      'Which outlets does it protect?',
    ]);
    const [first, second] = added.checks;
    if (!first || !second) throw new Error('Missing checks');

    const done = ComponentCheckSchema.parse(
      (
        await request(app)
          .put(`${base}/${first.id}`)
          .set('Authorization', auth)
          .send({ text: first.text, doneOn: '2026-12-03', answer: 'Trips and resets' })
          .expect(200)
      ).body,
    );
    expect(done.answer).toBe('Trips and resets');

    // Open checks come first.
    const detail = ComponentDetailSchema.parse(
      (
        await request(app)
          .get(`/homes/${home.id}/components/${outlet.id}`)
          .set('Authorization', auth)
          .expect(200)
      ).body,
    );
    expect(detail.checks.map((c) => c.id)).toEqual([second.id, first.id]);
    expect(detail.openChecks).toBe(1);

    await request(app).delete(`${base}/${second.id}`).set('Authorization', auth).expect(204);
    const other = await asNewUser();
    await request(app).delete(`${base}/${first.id}`).set('Authorization', other.auth).expect(404);
  });

  it('keeps a component’s condition unless it is changed', async () => {
    const { auth } = await asNewUser();
    const house = houseApi(app, auth);
    const home = await house.home();
    const fan = await house.component(home.id, {
      name: unique('Exhaust fan'),
      condition: 'not_working',
    });
    expect(fan.condition).toBe('not_working');
    expect((await house.component(home.id)).condition).toBe('working');

    const res = await request(app)
      .put(`/homes/${home.id}/components/${fan.id}`)
      .set('Authorization', auth)
      .send({ name: fan.name, category: fan.category, notes: 'Motor hums' })
      .expect(200);
    expect(ComponentDetailSchema.parse(res.body)).toMatchObject({
      condition: 'not_working',
      notes: 'Motor hums',
    });
  });
});
