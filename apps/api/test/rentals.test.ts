import {
  AddPaymentsResultSchema,
  ApiErrorSchema,
  HomeDocumentSchema,
  HomeSchema,
  LeaseDetailSchema,
  ProjectDetailSchema,
  RentalYearSummarySchema,
  TenantRequestSchema,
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

/** An ISO date some days from today. */
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`;

/** A home lived in until mid-2022, rented out since. */
async function rental() {
  const user = await asNewUser();
  const house = houseApi(app, user.auth);
  const home = await house.home();
  const api = {
    get: (path: string) =>
      request(app).get(`/homes/${home.id}${path}`).set('Authorization', user.auth),
    post: (path: string, body: object) =>
      request(app).post(`/homes/${home.id}${path}`).set('Authorization', user.auth).send(body),
    put: (path: string, body: object) =>
      request(app).put(`/homes/${home.id}${path}`).set('Authorization', user.auth).send(body),
  };
  await api
    .put('/periods', {
      periods: [
        { use: 'residence', startedOn: '2016-05-01', endedOn: '2022-08-15' },
        { use: 'rental', startedOn: '2022-09-01' },
      ],
    })
    .expect(200);
  return { ...user, house, home, api };
}

async function addLease(api: Awaited<ReturnType<typeof rental>>['api'], body: object) {
  const res = await api.post('/leases', body).expect(201);
  return LeaseDetailSchema.parse(res.body);
}

describe('rentals', () => {
  it('records when the home was lived in or rented, and marks jobs accordingly', async () => {
    const { auth, house, home, api } = await rental();

    const res = await request(app).get(`/homes/${home.id}`).set('Authorization', auth);
    expect(HomeSchema.parse(res.body)).toMatchObject({ currentUse: 'rental', hasRental: true });

    const before = await house.project(home.id, { completedOn: '2020-06-01' });
    const after = await house.project(home.id, { completedOn: '2024-06-01' });
    expect(before.homeUse).toBe('residence');
    expect(after.homeUse).toBe('rental');

    await api
      .put('/periods', {
        periods: [
          { use: 'residence', startedOn: '2016-05-01', endedOn: '2023-01-01' },
          { use: 'rental', startedOn: '2022-09-01' },
        ],
      })
      .expect(400);
  });

  it('keeps each set of tenants as a lease, with its broker, rent and deposit', async () => {
    const { api } = await rental();
    const brokerName = unique('Harbor Realty');
    const lease = await addLease(api, {
      terms: [
        {
          startsOn: '2024-09-01',
          endsOn: '2025-08-31',
          rentCents: '3,200.00',
          brokerFeeCents: '3,200.00',
        },
      ],
      depositCents: '3,200.00',
      brokerName,
      tenants: [{ name: 'Sam Okafor', email: 'sam@example.com' }, { name: 'Ana Lee' }],
    });
    // No move-out date yet, so it's still current after its end date (month-to-month).
    expect(lease).toMatchObject({
      status: 'current',
      broker: { name: brokerName },
      tenants: [{ name: 'Sam Okafor', email: 'sam@example.com' }, { name: 'Ana Lee' }],
    });

    const rent = (receivedOn: string, extra: object = {}) => ({
      receivedOn,
      amountCents: '3,200.00',
      forMonth: receivedOn,
      method: 'zelle',
      ...extra,
    });
    await api
      .post(`/leases/${lease.id}/rent`, {
        payments: [rent('2024-09-01', { kind: 'deposit' }), rent('2024-09-01'), rent('2024-10-01')],
      })
      .expect(201);
    const res = await api
      .post(`/leases/${lease.id}/rent`, { payments: [rent('2024-10-01'), rent('2024-11-01')] })
      .expect(201);
    const detail = LeaseDetailSchema.parse(res.body);
    expect(detail.received.map((r) => `${r.kind} ${r.receivedOn}`)).toEqual([
      'deposit 2024-09-01',
      'rent 2024-09-01',
      'rent 2024-10-01',
      'rent 2024-11-01',
    ]);
    expect(detail.receivedCents).toBe(960000);
  });

  it('tracks tenant requests to the job that dealt with them', async () => {
    const { house, home, api } = await rental();
    const lease = await addLease(api, {
      terms: [{ startsOn: daysFromNow(-200), endsOn: daysFromNow(40) }],
      tenants: [{ name: 'Sam Okafor' }],
    });

    const created = TenantRequestSchema.parse(
      (
        await api
          .post('/requests', {
            leaseId: lease.id,
            requestedOn: daysFromNow(-3),
            title: 'Dishwasher leaks',
            details: 'Water under the door after each run',
          })
          .expect(201)
      ).body,
    );
    expect(created).toMatchObject({
      status: 'new',
      kind: 'repair',
      lease: { id: lease.id, tenantNames: ['Sam Okafor'] },
    });

    const todos = TodosSchema.parse((await api.get('/todos')).body);
    expect(todos.openRequests.map((r) => r.id)).toContain(created.id);
    expect(todos.leasesEnding.map((l) => l.id)).toContain(lease.id);

    const job = await house.project(home.id, { title: 'Dishwasher door gasket' });
    const done = TenantRequestSchema.parse(
      (
        await api
          .put(`/requests/${created.id}`, {
            ...created,
            leaseId: lease.id,
            status: 'done',
            projectId: job.id,
          })
          .expect(200)
      ).body,
    );
    expect(done).toMatchObject({
      status: 'done',
      resolvedOn: daysFromNow(0),
      project: { id: job.id, title: 'Dishwasher door gasket' },
    });
    const after = TodosSchema.parse((await api.get('/todos')).body);
    expect(after.openRequests.map((r) => r.id)).not.toContain(created.id);
  });

  it('sums a rental year for taxes: income, expenses by category and improvements', async () => {
    const { auth, house, home, api } = await rental();
    const lease = await addLease(api, {
      terms: [{ startsOn: '2025-01-01', rentCents: '3,000.00', brokerFeeCents: '1,500.00' }],
      tenants: [{ name: 'Ana Lee' }],
    });
    await api
      .post(`/leases/${lease.id}/rent`, {
        payments: [
          { kind: 'deposit', receivedOn: '2025-01-01', amountCents: '3,000.00' },
          { receivedOn: '2025-01-01', amountCents: '3,000.00' },
          { receivedOn: '2025-02-01', amountCents: '3,000.00' },
          { kind: 'late_fee', receivedOn: '2025-02-08', amountCents: '75.00' },
        ],
      })
      .expect(201);
    const repair = await house.project(home.id, {
      completedOn: '2025-03-10',
      costCents: '400.00',
      taxTreatment: 'repair',
    });
    const roof = await house.project(home.id, {
      completedOn: '2025-06-01',
      costCents: '12,000.00',
      taxTreatment: 'improvement',
    });
    const unsorted = await house.project(home.id, {
      completedOn: '2025-07-01',
      costCents: '90.00',
    });
    const insurance = AddPaymentsResultSchema.parse(
      (
        await request(app)
          .post(`/homes/${home.id}/payments`)
          .set('Authorization', auth)
          .send({
            payments: [
              {
                paidOn: '2025-04-01',
                amountCents: '1,100.00',
                method: 'card',
                expenseCategory: 'insurance',
                vendorName: unique('Landlord Insurance Co'),
              },
            ],
          })
      ).body,
    );

    const summary = RentalYearSummarySchema.parse(
      (await api.get('/rental-summary?year=2025').expect(200)).body,
    );
    expect(summary).toMatchObject({
      year: 2025,
      rentalDays: 365,
      incomeCents: 607500,
      depositsCents: 300000,
      expensesCents: 40000 + 110000 + 150000,
    });
    expect(summary.expenses).toEqual(
      expect.arrayContaining([
        { category: 'repairs', cents: 40000 },
        { category: 'insurance', cents: 110000 },
        { category: 'commissions', cents: 150000 },
      ]),
    );
    // Rent was due every month of 2025; only January and February came in.
    expect(summary.rentDueCents).toBe(12 * 300000);
    expect(summary.shortMonths.map((m) => m.month)).toEqual(
      ['03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m) => `2025-${m}`),
    );
    expect(summary.improvements.map((j) => j.id)).toEqual([roof.id]);
    expect(summary.unclassified.map((j) => j.id)).toEqual([unsorted.id]);
    expect(repair.taxTreatment).toBe('repair');

    const todos = TodosSchema.parse((await api.get('/todos')).body);
    expect(todos.jobsToClassify.map((p) => p.id)).toContain(unsorted.id);
    expect(todos.unmatchedPayments.map((p) => p.id)).not.toContain(insurance.added[0]?.id);
  });

  it('keeps home documents, warning before one expires unless it was replaced', async () => {
    const { api } = await rental();
    const res = await api
      .post('/documents', {
        documents: [
          {
            kind: 'insurance',
            name: 'Landlord policy 2025',
            url: drive('a'),
            expiresOn: daysFromNow(10),
          },
          { kind: 'deed', name: 'Deed', url: drive('b') },
        ],
      })
      .expect(201);
    const [, policy] = HomeDocumentSchema.array().parse(res.body);
    expect(policy).toMatchObject({ kind: 'insurance', expiresOn: daysFromNow(10) });

    const before = TodosSchema.parse((await api.get('/todos')).body);
    expect(before.documentsExpiring.map((d) => d.name)).toEqual(['Landlord policy 2025']);

    await api
      .post('/documents', {
        documents: [
          { kind: 'insurance', name: 'Policy (again)', url: drive('a') },
          {
            kind: 'insurance',
            name: 'Landlord policy 2026',
            url: drive('c'),
            expiresOn: daysFromNow(375),
          },
        ],
      })
      .expect(201);
    const after = TodosSchema.parse((await api.get('/todos')).body);
    expect(after.documentsExpiring).toEqual([]);
    const all = HomeDocumentSchema.array().parse((await api.get('/documents')).body);
    expect(all.map((d) => d.name)).not.toContain('Policy (again)');
  });

  it('keeps leases, requests and documents inside the home', async () => {
    const { api, home } = await rental();
    const other = await rental();
    const theirLease = await addLease(other.api, {
      terms: [{ startsOn: '2025-01-01' }],
      tenants: [{ name: 'Someone' }],
    });

    const res = await api
      .post('/requests', { leaseId: theirLease.id, requestedOn: '2025-02-01', title: 'Leak' })
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('invalid_reference');
    await api.get(`/leases/${theirLease.id}`).expect(404);
    await request(app)
      .get(`/homes/${home.id}/documents`)
      .set('Authorization', other.auth)
      .expect(404);
    await request(app)
      .post(`/homes/${home.id}/leases`)
      .set('Authorization', other.auth)
      .send({ terms: [{ startsOn: '2025-01-01' }], tenants: [{ name: 'Someone' }] })
      .expect(404);
  });
});

describe('lease terms', () => {
  it('keeps renewals with their own rent, and seasonal charges, in the rent due', async () => {
    const { api } = await rental();
    const parking = { label: 'Parking', amountCents: '100.00', months: '6-10' };
    const lease = await addLease(api, {
      terms: [
        {
          startsOn: '2025-09-01',
          endsOn: '2026-08-31',
          rentCents: '3,950.00',
          brokerFeeCents: '4,000.00',
          charges: [parking],
        },
        {
          startsOn: '2026-09-01',
          endsOn: '2027-08-31',
          rentCents: '4,000.00',
          signedOn: '2026-07-09',
          brokerFeeCents: '320.00',
          charges: [parking],
        },
      ],
      tenants: [{ name: unique('Tenant') }],
    });
    expect(lease).toMatchObject({
      startsOn: '2025-09-01',
      endsOn: '2027-08-31',
      rentCents: 400000,
      brokerFeeCents: 432000,
    });
    expect(lease.terms[1]).toMatchObject({
      signedOn: '2026-07-09',
      charges: [{ label: 'Parking', amountCents: 10000, months: [6, 7, 8, 9, 10] }],
    });

    const detail = LeaseDetailSchema.parse(
      (
        await api
          .post(`/leases/${lease.id}/rent`, {
            payments: [{ receivedOn: '2026-06-01', amountCents: '3,950.00' }],
          })
          .expect(201)
      ).body,
    );
    const due = Object.fromEntries(detail.schedule.map((m) => [m.month, m]));
    expect(due['2026-05']?.dueCents).toBe(395000);
    expect(due['2026-06']).toEqual({ month: '2026-06', dueCents: 405000, receivedCents: 395000 });
    expect(due['2026-09']?.dueCents).toBe(410000);

    const todos = TodosSchema.parse((await api.get('/todos')).body);
    expect(todos.rentShortfalls).toContainEqual(
      expect.objectContaining({ leaseId: lease.id, month: '2026-06', receivedCents: 395000 }),
    );
  });

  it('reads a lease saved before terms existed as one term', async () => {
    const { home, api } = await rental();
    const row = await db.orm.public.Lease.create({
      homeId: home.id,
      startsOn: '2023-09-01',
      endsOn: '2024-08-31',
      movedOutOn: '2024-08-31',
      rentCents: 300000,
      depositCents: null,
      brokerVendorId: null,
      brokerFeeCents: 250000,
      notes: null,
    });
    const lease = LeaseDetailSchema.parse((await api.get(`/leases/${row.id}`).expect(200)).body);
    expect(lease.terms).toEqual([
      {
        startsOn: '2023-09-01',
        endsOn: '2024-08-31',
        rentCents: 300000,
        signedOn: null,
        brokerFeeCents: 250000,
        document: null,
        charges: [],
      },
    ]);
    // September 2023 through August 2024: twelve months.
    expect(lease.schedule).toHaveLength(12);
  });
});

describe('lease tenants', () => {
  it('keep their ids when the lease is saved again, renamed by id or matched by name', async () => {
    const { api } = await rental();
    const lease = await addLease(api, {
      terms: [{ startsOn: '2025-09-01' }],
      tenants: [{ name: 'Aidan' }, { name: 'Liam' }, { name: 'Moving out' }],
    });
    const [aidan, liam] = lease.tenants;

    const res = await api
      .put(`/leases/${lease.id}`, {
        terms: [{ startsOn: '2025-09-01' }],
        tenants: [
          { name: 'liam', email: 'liam@example.com' },
          { id: aidan?.id, name: 'Aidan Murphy' },
          { name: 'New roommate' },
        ],
      })
      .expect(200);
    const tenants = LeaseDetailSchema.parse(res.body).tenants;

    expect(tenants.map((t) => [t.id, t.name])).toEqual([
      [liam?.id, 'liam'],
      [aidan?.id, 'Aidan Murphy'],
      [expect.any(Number), 'New roommate'],
    ]);
    expect(tenants.map((t) => t.id)).not.toContain(lease.tenants[2]?.id);
  });
});

describe('tax treatment', () => {
  it('marks a job repair or improvement on its own', async () => {
    const { home, house, api } = await rental();
    const job = await house.project(home.id, { completedOn: '2025-05-01', costCents: '300.00' });
    const res = await api
      .put(`/projects/${job.id}/tax-treatment`, { taxTreatment: 'improvement' })
      .expect(200);
    expect(ProjectDetailSchema.parse(res.body)).toMatchObject({
      taxTreatment: 'improvement',
      costCents: 30000,
    });
  });
});
