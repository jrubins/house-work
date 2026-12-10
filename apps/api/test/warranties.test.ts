import {
  ApiErrorSchema,
  HomeSummarySchema,
  ProjectDetailSchema,
  TodosSchema,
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

async function setup() {
  const user = await asNewUser();
  const house = houseApi(app, user.auth);
  const home = await house.home();
  return { ...user, house, home };
}

/** An ISO date `days` from today. */
const inDays = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

describe('warranties', () => {
  it('keeps several warranties per job, each with its end date or for life', async () => {
    const { house, home } = await setup();
    const roof = await house.component(home.id, { name: unique('Roof') });

    const project = await house.project(home.id, {
      warranties: [
        { kind: 'workmanship', expiresOn: '2034-08-29' },
        { kind: 'manufacturer', lifetime: true, expiresOn: '2099-01-01', componentId: roof.id },
      ],
    });

    expect(project.warranties).toEqual([
      expect.objectContaining({
        kind: 'workmanship',
        expiresOn: '2034-08-29',
        lifetime: false,
        component: null,
      }),
      // Lifetime wins over a date given by mistake.
      expect.objectContaining({
        kind: 'manufacturer',
        expiresOn: null,
        lifetime: true,
        component: { id: roof.id, name: roof.name },
      }),
    ]);
  });

  it('needs an end date unless it is for life', async () => {
    const { auth, home } = await setup();
    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'HVAC',
        category: 'hvac',
        completedOn: '2025-12-01',
        warranties: [{ kind: 'labor' }],
      })
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('validation_error');
  });

  it('matches a warranty to a component by name when logging in one step', async () => {
    const { auth, home } = await setup();
    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'Furnace and AC',
        category: 'hvac',
        completedOn: '2025-12-01',
        newComponents: [{ name: 'Furnace – 2nd Floor', action: 'installed' }],
        warranties: [
          { kind: 'labor', expiresOn: '2027-12-01' },
          { kind: 'parts', expiresOn: '2035-12-01', componentName: 'furnace 2nd floor' },
        ],
      })
      .expect(201);
    const project = ProjectDetailSchema.parse(res.body);
    expect(project.warranties.map((w) => [w.kind, w.component?.name ?? null])).toEqual([
      ['labor', null],
      ['parts', 'Furnace – 2nd Floor'],
    ]);
  });

  it('shows job warranties ending within a year on the overview', async () => {
    const { auth, house, home } = await setup();
    const project = await house.project(home.id, {
      title: unique('Gutters'),
      warranties: [
        { kind: 'labor', expiresOn: inDays(30) },
        { kind: 'parts', expiresOn: inDays(800) },
      ],
    });

    const res = await request(app).get(`/homes/${home.id}/summary`).set('Authorization', auth);
    const { warrantiesEndingSoon } = HomeSummarySchema.parse(res.body);
    expect(warrantiesEndingSoon).toEqual([
      {
        name: `${project.title} (labor)`,
        expiresOn: inDays(30),
        componentId: null,
        projectId: project.id,
      },
    ]);
  });
});

describe('payments', () => {
  it('records what was paid and how, and lists balances still owed', async () => {
    const { auth, house, home } = await setup();
    const partial = await house.project(home.id, {
      costCents: '2,000.00',
      amountPaidCents: '500.00',
      paymentMethod: 'check',
      noInvoice: true,
    });
    const paid = await house.project(home.id, {
      costCents: '300.00',
      amountPaidCents: '300.00',
      paymentMethod: 'card',
      costEstimated: true,
      noInvoice: true,
    });
    // No amount paid and no payments means paid in full; 0 means nothing paid yet.
    const paidInFull = await house.project(home.id, { costCents: '80.00', noInvoice: true });
    const unpaid = await house.project(home.id, {
      costCents: '68.00',
      amountPaidCents: '0',
      noInvoice: true,
    });

    expect(partial).toMatchObject({ amountPaidCents: 50000, paymentMethod: 'check' });
    expect(paid).toMatchObject({ costEstimated: true, paymentMethod: 'card' });

    const res = await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth);
    const { projectsWithBalance } = TodosSchema.parse(res.body);
    const balances = projectsWithBalance.map((b) => [b.project.id, b.balanceCents]);
    expect(balances).toContainEqual([partial.id, 150000]);
    expect(balances).toContainEqual([unpaid.id, 6800]);
    expect(balances.map(([id]) => id)).not.toContain(paid.id);
    expect(balances.map(([id]) => id)).not.toContain(paidInFull.id);
  });

  it('rejects an unknown payment method', async () => {
    const { auth, home } = await setup();
    await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({ title: 'X', category: 'other', completedOn: '2025-01-01', paymentMethod: 'barter' })
      .expect(400);
  });
});

describe('vendor contacts', () => {
  it('keeps the people at a vendor, replaced on update', async () => {
    const { auth, home } = await setup();
    const created = await request(app)
      .post(`/homes/${home.id}/vendors`)
      .set('Authorization', auth)
      .send({
        name: unique('Abt'),
        contacts: [
          { name: 'Mario', role: 'Sales', phone: '(555) 010-1000' },
          { name: 'Dana', role: 'Delivery', email: 'dana@abt.example' },
        ],
      })
      .expect(201);
    const vendor = VendorSchema.parse(created.body);
    expect(vendor.contacts.map((c) => [c.name, c.role])).toEqual([
      ['Mario', 'Sales'],
      ['Dana', 'Delivery'],
    ]);

    const updated = await request(app)
      .put(`/homes/${home.id}/vendors/${vendor.id}`)
      .set('Authorization', auth)
      .send({ name: vendor.name, contacts: [{ name: 'Mario', role: 'Sales manager' }] })
      .expect(200);
    // Mario keeps his id (matched by name); Dana, left out, is removed.
    const mario = vendor.contacts.find((c) => c.name === 'Mario');
    expect(VendorSchema.parse(updated.body).contacts).toEqual([
      expect.objectContaining({ id: mario?.id, name: 'Mario', role: 'Sales manager', phone: null }),
    ]);

    const list = await request(app).get(`/homes/${home.id}/vendors`).set('Authorization', auth);
    expect(
      VendorSummarySchema.array()
        .parse(list.body)
        .find((v) => v.id === vendor.id)?.contacts,
    ).toHaveLength(1);
  });

  it('validates a contact’s email', async () => {
    const { auth, home } = await setup();
    await request(app)
      .post(`/homes/${home.id}/vendors`)
      .set('Authorization', auth)
      .send({ name: unique('Volt'), contacts: [{ name: 'Sam', email: 'nope' }] })
      .expect(400);
  });
});
