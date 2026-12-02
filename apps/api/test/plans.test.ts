import {
  AddPaymentsResultSchema,
  ApiErrorSchema,
  ComponentDetailSchema,
  MaintenanceTaskSchema,
  PlanDetailSchema,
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

/** An ISO date some days from today. */
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function addPlan(auth: string, homeId: number, body: object) {
  const res = await request(app)
    .post(`/homes/${homeId}/plans`)
    .set('Authorization', auth)
    .send(body)
    .expect(201);
  return PlanDetailSchema.parse(res.body);
}

const comfortClub = (vendorName: string, componentIds: number[] = []) => ({
  name: 'Comfort Club',
  kind: 'maintenance',
  vendorName,
  startedOn: '2025-07-15',
  termMonths: 12,
  priceCents: '189.00',
  billing: 'yearly',
  includedVisits: 2,
  visitLabel: 'tune-up',
  discountPercent: 15,
  laborWarrantyMonths: 24,
  priorityService: true,
  waivedTripFee: true,
  componentIds,
});

describe('service plans', () => {
  it('records a membership, its covered components and a tune-up maintenance task', async () => {
    const { auth, house, home } = await setup();
    const furnace = await house.component(home.id, { name: unique('Furnace'), category: 'hvac' });
    const vendorName = unique('Graystone Mechanical');

    const plan = await addPlan(auth, home.id, comfortClub(vendorName, [furnace.id]));
    expect(plan).toMatchObject({
      vendor: { name: vendorName },
      status: 'active',
      priceCents: 18900,
      components: [{ id: furnace.id, name: furnace.name }],
      visitsUsed: 0,
    });
    expect(plan.renewsOn && plan.renewsOn > daysFromNow(0)).toBe(true);

    const tasks = MaintenanceTaskSchema.array().parse(
      (await request(app).get(`/homes/${home.id}/maintenance`).set('Authorization', auth)).body,
    );
    expect(tasks).toContainEqual(
      expect.objectContaining({ title: 'Tune-up (Comfort Club)', intervalMonths: 6 }),
    );

    const component = ComponentDetailSchema.parse(
      (
        await request(app)
          .get(`/homes/${home.id}/components/${furnace.id}`)
          .set('Authorization', auth)
      ).body,
    );
    expect(component.servicePlans).toEqual([
      {
        id: plan.id,
        name: 'Comfort Club',
        vendorName,
        renewsOn: plan.renewsOn,
        autoRenew: true,
      },
    ]);
  });

  it("links the vendor's jobs during the plan, applying its warranty and checking its discount", async () => {
    const { auth, home } = await setup();
    const vendorName = unique('Graystone Mechanical');
    const plan = await addPlan(auth, home.id, comfortClub(vendorName));

    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'Fall tune-up and capacitor',
        category: 'hvac',
        completedOn: '2025-10-14',
        vendorName,
        costCents: '240.00',
        planVisit: true,
        lineItems: [
          { description: 'Tune-up', amountCents: '0.00' },
          { description: 'Run capacitor', amountCents: '240.00' },
        ],
        warranties: [{ kind: 'labor', expiresOn: '2026-10-14' }],
      })
      .expect(201);
    const job = ProjectDetailSchema.parse(res.body);

    expect(job).toMatchObject({
      servicePlan: { id: plan.id, name: 'Comfort Club' },
      planVisit: true,
    });
    expect(job.warranties).toMatchObject([
      { kind: 'labor', expiresOn: '2027-10-14', note: 'Extended by Comfort Club' },
    ]);
    expect(job.warnings).toContain(
      'No member discount on the invoice: Comfort Club members get 15% off ($36.00 here).',
    );

    const after = PlanDetailSchema.parse(
      (await request(app).get(`/homes/${home.id}/plans/${plan.id}`).set('Authorization', auth))
        .body,
    );
    expect(after.projects).toEqual([expect.objectContaining({ id: job.id, planVisit: true })]);
    const tasks = MaintenanceTaskSchema.array().parse(
      (await request(app).get(`/homes/${home.id}/maintenance`).set('Authorization', auth)).body,
    );
    expect(tasks.find((t) => t.title === 'Tune-up (Comfort Club)')?.lastDoneOn).toBe('2025-10-14');
  });

  it('leaves jobs before the plan started, or by other vendors, unlinked', async () => {
    const { auth, house, home } = await setup();
    const vendorName = unique('Graystone Mechanical');
    await addPlan(auth, home.id, comfortClub(vendorName));

    const before = await house.project(home.id, { completedOn: '2025-01-10' });
    expect(before.servicePlan).toBeNull();
    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({ title: 'Early job', category: 'hvac', completedOn: '2025-03-01', vendorName })
      .expect(201);
    expect(ProjectDetailSchema.parse(res.body).servicePlan).toBeNull();
  });

  it('keeps membership fees apart from jobs and out of unmatched payments', async () => {
    const { auth, home } = await setup();
    const plan = await addPlan(auth, home.id, comfortClub(unique('Graystone')));

    const res = await request(app)
      .post(`/homes/${home.id}/payments`)
      .set('Authorization', auth)
      .send({
        payments: [
          { paidOn: '2025-07-15', amountCents: '189.00', method: 'card', servicePlanId: plan.id },
        ],
      })
      .expect(201);
    const [fee] = AddPaymentsResultSchema.parse(res.body).added;
    expect(fee).toMatchObject({ servicePlan: { id: plan.id }, vendor: { id: plan.vendor?.id } });

    const todos = TodosSchema.parse(
      (await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth)).body,
    );
    expect(todos.unmatchedPayments.map((p) => p.id)).not.toContain(fee?.id);
    const after = PlanDetailSchema.parse(
      (await request(app).get(`/homes/${home.id}/plans/${plan.id}`).set('Authorization', auth))
        .body,
    );
    expect(after).toMatchObject({ paidCents: 18900, payments: [{ id: fee?.id }] });
  });

  it('lists plans renewing soon and visits left unused as to-dos', async () => {
    const { auth, home } = await setup();
    // Started a year ago less ten days: renews in ten days, with no tune-ups used.
    const renewing = await addPlan(auth, home.id, {
      ...comfortClub(unique('Graystone')),
      startedOn: new Date(Date.now() - 355 * 86_400_000).toISOString().slice(0, 10),
    });
    const fresh = await addPlan(auth, home.id, {
      ...comfortClub(unique('Pest Pros')),
      kind: 'pest_control',
      name: 'Quarterly pest control',
      startedOn: daysFromNow(-5),
    });

    const todos = TodosSchema.parse(
      (await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth)).body,
    );
    expect(todos.plansRenewing.map((p) => p.id)).toContain(renewing.id);
    expect(todos.plansRenewing.map((p) => p.id)).not.toContain(fresh.id);
    expect(todos.plansWithUnusedVisits).toContainEqual({
      plan: expect.objectContaining({ id: renewing.id }) as unknown,
      visitsLeft: 2,
    });
  });

  it('rejects components from another home, and is private to the home', async () => {
    const { auth, home } = await setup();
    const other = await setup();
    const theirs = await other.house.component(other.home.id);

    const res = await request(app)
      .post(`/homes/${home.id}/plans`)
      .set('Authorization', auth)
      .send(comfortClub(unique('Graystone'), [theirs.id]))
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('invalid_reference');

    await request(app).get(`/homes/${home.id}/plans`).set('Authorization', other.auth).expect(404);
  });
});
