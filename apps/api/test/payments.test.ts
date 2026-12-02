import {
  AddPaymentsResultSchema,
  ApiErrorSchema,
  PaymentSchema,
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

async function addPayments(auth: string, homeId: number, body: object) {
  const res = await request(app)
    .post(`/homes/${homeId}/payments`)
    .set('Authorization', auth)
    .send(body)
    .expect(201);
  return AddPaymentsResultSchema.parse(res.body);
}

async function getProject(auth: string, homeId: number, id: number) {
  const res = await request(app)
    .get(`/homes/${homeId}/projects/${id}`)
    .set('Authorization', auth)
    .expect(200);
  return ProjectDetailSchema.parse(res.body);
}

describe('payments', () => {
  it('logs a job with its installments and works out what was paid and when', async () => {
    const { auth, home } = await setup();
    const zelle = { method: 'zelle', account: 'Joint …7586' };
    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'Heat pump, 2nd floor',
        category: 'hvac',
        completedOn: '2025-12-10',
        costCents: '10,311.85',
        vendorName: unique('Graystone Mechanical'),
        payments: [
          { ...zelle, paidOn: '2025-12-15', amountCents: '5,000.00', reference: 'Z-1' },
          { ...zelle, paidOn: '2026-02-10', amountCents: '2,600.00', reference: 'Z-2' },
          { ...zelle, paidOn: '2026-04-02', amountCents: '2,711.85', reference: 'Z-3' },
        ],
      })
      .expect(201);
    const project = ProjectDetailSchema.parse(res.body);

    expect(project).toMatchObject({
      amountPaidCents: 1031185,
      paymentMethod: 'zelle',
      paymentCount: 3,
      paidOffOn: '2026-04-02',
    });
    expect(project.payments.map((p) => p.reference)).toEqual(['Z-1', 'Z-2', 'Z-3']);
    expect(project.payments[0]).toMatchObject({
      method: 'zelle',
      account: 'Joint …7586',
      project: { id: project.id },
      vendor: { id: project.vendor?.id },
    });
  });

  it('keeps payments not matched to a job as to-dos until they are matched', async () => {
    const { auth, house, home } = await setup();
    const vendorName = unique('Graystone');
    const project = await house.project(home.id, { costCents: '1,000.00', noInvoice: true });

    const { added } = await addPayments(auth, home.id, {
      payments: [{ paidOn: '2026-03-01', amountCents: '400.00', method: 'card', vendorName }],
    });
    const payment = added[0];
    expect(payment).toMatchObject({ project: null, vendor: { name: vendorName } });

    const before = TodosSchema.parse(
      (await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth)).body,
    );
    expect(before.unmatchedPayments.map((p) => p.id)).toContain(payment?.id);

    const res = await request(app)
      .put(`/homes/${home.id}/payments/${payment?.id}`)
      .set('Authorization', auth)
      .send({ ...payment, vendorId: payment?.vendor?.id, projectId: project.id })
      .expect(200);
    expect(PaymentSchema.parse(res.body).project).toEqual({ id: project.id, title: project.title });

    const after = TodosSchema.parse(
      (await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth)).body,
    );
    expect(after.unmatchedPayments.map((p) => p.id)).not.toContain(payment?.id);
    expect(after.projectsWithBalance).toContainEqual({
      project: expect.objectContaining({ id: project.id, amountPaidCents: 40000 }) as unknown,
      balanceCents: 60000,
    });
  });

  it('skips payments already recorded, so an export can be imported twice', async () => {
    const { auth, home } = await setup();
    const vendorName = unique('Vendor');
    const lines = [
      { paidOn: '2026-01-05', amountCents: '120.00', method: 'card', vendorName },
      {
        paidOn: '2026-01-09',
        amountCents: '75.50',
        method: 'check',
        reference: '1042',
        vendorName,
      },
    ];
    const first = await addPayments(auth, home.id, { payments: lines });
    expect(first.added).toHaveLength(2);

    const again = await addPayments(auth, home.id, {
      payments: [...lines, { ...lines[0], paidOn: '2026-01-06' }],
    });
    expect(again.added.map((p) => p.paidOn)).toEqual(['2026-01-06']);
    expect(again.duplicates.map((d) => d.index)).toEqual([0, 1]);
    expect(again.duplicates[1]?.existing.id).toBe(first.added[1]?.id);

    const forced = await addPayments(auth, home.id, { payments: [lines[0]], allowDuplicate: true });
    expect(forced.added).toHaveLength(1);
  });

  it('removes a payment, and the project goes back to its own amount', async () => {
    const { auth, house, home } = await setup();
    const project = await house.project(home.id, { amountPaidCents: '50.00' });
    const { added } = await addPayments(auth, home.id, {
      payments: [
        { paidOn: '2026-01-05', amountCents: '80.00', method: 'cash', projectId: project.id },
      ],
    });
    expect((await getProject(auth, home.id, project.id)).amountPaidCents).toBe(8000);

    await request(app)
      .delete(`/homes/${home.id}/payments/${added[0]?.id}`)
      .set('Authorization', auth)
      .expect(204);
    expect(await getProject(auth, home.id, project.id)).toMatchObject({
      amountPaidCents: 5000,
      paymentCount: 0,
    });
  });

  it("rejects a project from another home, and can't be read outside the home", async () => {
    const { auth, home } = await setup();
    const other = await setup();
    const theirs = await other.house.project(other.home.id);

    const res = await request(app)
      .post(`/homes/${home.id}/payments`)
      .set('Authorization', auth)
      .send({
        payments: [
          { paidOn: '2026-01-05', amountCents: 100, method: 'cash', projectId: theirs.id },
        ],
      })
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('invalid_reference');

    await request(app)
      .get(`/homes/${home.id}/payments`)
      .set('Authorization', other.auth)
      .expect(404);
  });
});
