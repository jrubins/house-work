import { ApiErrorSchema, MaintenanceTaskSchema, TodosSchema } from '@app/shared';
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

const isoDaysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function addTask(auth: string, homeId: number, body: object) {
  const res = await request(app)
    .post(`/homes/${homeId}/maintenance`)
    .set('Authorization', auth)
    .send(body)
    .expect(201);
  return MaintenanceTaskSchema.parse(res.body);
}

describe('maintenance', () => {
  it('works out when a task is next due', async () => {
    const { auth, house, home } = await setup();
    const pump = await house.component(home.id, { name: unique('Backup sump pump') });

    const task = await addTask(auth, home.id, {
      title: 'Service the backup pump',
      intervalMonths: '6',
      lastDoneOn: '2025-05-17',
      componentId: pump.id,
    });

    expect(task).toMatchObject({
      intervalMonths: 6,
      lastDoneOn: '2025-05-17',
      dueOn: '2025-11-17',
      component: { id: pump.id, name: pump.name },
    });
  });

  it('marks a task done, moving its due date on', async () => {
    const { auth, home } = await setup();
    const task = await addTask(auth, home.id, { title: 'Clean dryer vent', intervalMonths: 12 });
    expect(task.dueOn).toBeNull();

    const res = await request(app)
      .post(`/homes/${home.id}/maintenance/${task.id}/done`)
      .set('Authorization', auth)
      .send({ doneOn: '2026-03-01' })
      .expect(200);
    expect(MaintenanceTaskSchema.parse(res.body)).toMatchObject({
      lastDoneOn: '2026-03-01',
      dueOn: '2027-03-01',
    });
  });

  it('needs a title and an interval', async () => {
    const { auth, home } = await setup();
    const res = await request(app)
      .post(`/homes/${home.id}/maintenance`)
      .set('Authorization', auth)
      .send({ title: '' })
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('validation_error');
  });

  it('lists due maintenance and projects to confirm as to-dos', async () => {
    const { auth, house, home } = await setup();
    const never = await addTask(auth, home.id, {
      title: unique('Replace water panel'),
      intervalMonths: 12,
    });
    const soon = await addTask(auth, home.id, {
      title: unique('Test GFCIs'),
      intervalMonths: 1,
      lastDoneOn: isoDaysFromNow(-20),
    });
    const later = await addTask(auth, home.id, {
      title: unique('Gutter clean'),
      intervalMonths: 12,
      lastDoneOn: isoDaysFromNow(-5),
    });
    const estimated = await house.project(home.id, { costEstimated: true, noInvoice: true });
    const exact = await house.project(home.id, { noInvoice: true });

    const res = await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth);
    const todos = TodosSchema.parse(res.body);

    expect(todos.maintenanceDue.map((t) => t.id)).toEqual([never.id, soon.id]);
    expect(todos.maintenanceDue.map((t) => t.id)).not.toContain(later.id);
    expect(todos.projectsToConfirm.map((p) => p.id)).toEqual([estimated.id]);
    expect(todos.projectsToConfirm.map((p) => p.id)).not.toContain(exact.id);
  });

  it("can't be read or changed outside the home", async () => {
    const { auth, home } = await setup();
    const task = await addTask(auth, home.id, { title: 'Flush water heater', intervalMonths: 12 });
    const stranger = await asNewUser();

    await request(app)
      .get(`/homes/${home.id}/maintenance`)
      .set('Authorization', stranger.auth)
      .expect(404);
    await request(app)
      .post(`/homes/${home.id}/maintenance/${task.id}/done`)
      .set('Authorization', stranger.auth)
      .send({})
      .expect(404);
  });
});
