import {
  ApiErrorSchema,
  ComponentDetailSchema,
  HomeSummarySchema,
  ProjectDetailSchema,
  ProjectSummarySchema,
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

async function listProjects(auth: string, homeId: number, query = '') {
  const res = await request(app)
    .get(`/homes/${homeId}/projects${query}`)
    .set('Authorization', auth)
    .expect(200);
  return ProjectSummarySchema.array().parse(res.body);
}

describe('projects', () => {
  it('logs work with its room, vendor, components and invoice lines', async () => {
    const { auth, house, home } = await setup();
    const room = await house.room(home.id, unique('Basement'));
    const vendor = await house.vendor(home.id, unique('Northside Heating'));
    const furnace = await house.component(home.id, { name: 'Furnace', category: 'hvac' });

    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'Furnace replaced',
        category: 'hvac',
        completedOn: '2026-11-14',
        roomId: String(room.id),
        vendorId: vendor.id,
        costCents: '6,850.00',
        invoiceNumber: 'NH-20931',
        warranty: '10-year parts',
        notes: 'Filter is now 16x25x4',
        components: [{ componentId: furnace.id, action: 'replaced' }],
        lineItems: [
          { description: 'Lennox furnace', quantity: '1', amountCents: '4,380.00' },
          { description: 'Labor', quantity: '10 h', amountCents: 135000 },
        ],
      })
      .expect(201);
    const project = ProjectDetailSchema.parse(res.body);

    expect(project).toMatchObject({
      title: 'Furnace replaced',
      completedOn: '2026-11-14',
      costCents: 685000,
      room: { id: room.id, name: room.name },
      vendor: { id: vendor.id, name: vendor.name },
      components: [{ id: furnace.id, name: 'Furnace', action: 'replaced' }],
      lineItems: [
        { description: 'Lennox furnace', quantity: '1', amountCents: 438000 },
        { description: 'Labor', quantity: '10 h', amountCents: 135000 },
      ],
    });
    expect(await listProjects(auth, home.id)).toContainEqual(ProjectSummarySchema.parse(project));
  });

  it('keeps credits on the invoice as negative line items', async () => {
    const { house, home } = await setup();

    const project = await house.project(home.id, {
      costCents: '4,677.00',
      lineItems: [
        { description: 'Furnace and install', amountCents: '5,277.00' },
        { description: 'Utility rebate', amountCents: '(600.00)' },
      ],
    });

    expect(project.costCents).toBe(467700);
    expect(project.lineItems.map((item) => item.amountCents)).toEqual([527700, -60000]);
  });

  it('stores line item kinds, keeps discounts negative and warns when lines miss the total', async () => {
    const { house, home } = await setup();

    const project = await house.project(home.id, {
      costCents: '1,000.00',
      lineItems: [
        { kind: 'item', description: 'Install', amountCents: '1,000.00' },
        { kind: 'tax', description: 'Sales tax', amountCents: '80.00' },
        // Typed as a positive number: a discount is still stored as negative.
        { kind: 'discount', description: 'Cash discount', amountCents: '50.00' },
      ],
    });

    expect(project.lineItems.map((l) => [l.kind, l.amountCents])).toEqual([
      ['item', 100000],
      ['tax', 8000],
      ['discount', -5000],
    ]);
    expect(project.warnings).toEqual([
      'The line items add up to $1,030.00, but the total is $1,000.00.',
    ]);

    const balanced = await house.project(home.id, {
      costCents: '1,030.00',
      lineItems: project.lineItems.map(({ kind, description, amountCents }) => ({
        kind,
        description,
        amountCents,
      })),
    });
    expect(balanced.warnings).toEqual([]);
  });

  it('records the install date and history of replaced components', async () => {
    const { auth, house, home } = await setup();
    const heater = await house.component(home.id, {
      name: 'Water heater',
      installedOn: '2003-01-01',
    });
    await house.project(home.id, {
      title: 'Thermocouple',
      completedOn: '2022-01-10',
      components: [{ componentId: heater.id, action: 'repaired' }],
    });
    await house.project(home.id, {
      title: 'New water heater',
      completedOn: '2015-03-12',
      components: [{ componentId: heater.id, action: 'replaced' }],
    });

    const res = await request(app)
      .get(`/homes/${home.id}/components/${heater.id}`)
      .set('Authorization', auth)
      .expect(200);
    const detail = ComponentDetailSchema.parse(res.body);

    expect(detail.installedOn).toBe('2015-03-12');
    expect(detail.lastWorkOn).toBe('2022-01-10');
    expect(detail.history.map((h) => [h.title, h.action])).toEqual([
      ['Thermocouple', 'repaired'],
      ['New water heater', 'replaced'],
    ]);
  });

  it('lists newest first and filters by category, room and component', async () => {
    const { auth, house, home } = await setup();
    const kitchen = await house.room(home.id);
    const sink = await house.component(home.id);
    const older = await house.project(home.id, {
      completedOn: '2024-04-02',
      category: 'electrical',
    });
    const newer = await house.project(home.id, {
      completedOn: '2026-09-03',
      roomId: kitchen.id,
      components: [{ componentId: sink.id, action: 'installed' }],
    });

    const ids = (await listProjects(auth, home.id)).map((p) => p.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));

    expect((await listProjects(auth, home.id, '?category=electrical')).map((p) => p.id)).toEqual([
      older.id,
    ]);
    expect((await listProjects(auth, home.id, `?roomId=${kitchen.id}`)).map((p) => p.id)).toEqual([
      newer.id,
    ]);
    expect((await listProjects(auth, home.id, `?componentId=${sink.id}`)).map((p) => p.id)).toEqual(
      [newer.id],
    );
  });

  it('replaces components and line items on update', async () => {
    const { auth, house, home } = await setup();
    const first = await house.component(home.id);
    const second = await house.component(home.id);
    const project = await house.project(home.id, {
      components: [{ componentId: first.id, action: 'serviced' }],
      lineItems: [{ description: 'Old line', amountCents: 100 }],
    });

    const res = await request(app)
      .put(`/homes/${home.id}/projects/${project.id}`)
      .set('Authorization', auth)
      .send({
        title: 'Edited',
        category: 'plumbing',
        completedOn: '2025-06-01',
        components: [{ componentId: second.id, action: 'repaired' }],
        lineItems: [{ description: 'New line', amountCents: '12.00' }],
      })
      .expect(200);

    expect(ProjectDetailSchema.parse(res.body)).toMatchObject({
      title: 'Edited',
      components: [{ id: second.id, action: 'repaired' }],
      lineItems: [{ description: 'New line', amountCents: 1200 }],
    });
  });

  it("refuses components from someone else's home", async () => {
    const { auth, home } = await setup();
    const other = await setup();
    const theirs = await other.house.component(other.home.id);

    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'Sneaky',
        category: 'plumbing',
        completedOn: '2025-01-01',
        components: [{ componentId: theirs.id, action: 'replaced' }],
      })
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('invalid_reference');
  });

  it("can't be read or deleted outside the home", async () => {
    const { house, home } = await setup();
    const project = await house.project(home.id);
    const stranger = await asNewUser();

    await request(app)
      .get(`/homes/${home.id}/projects/${project.id}`)
      .set('Authorization', stranger.auth)
      .expect(404);
    await request(app)
      .delete(`/homes/${home.id}/projects/${project.id}`)
      .set('Authorization', stranger.auth)
      .expect(404);
  });

  it('deletes a project', async () => {
    const { auth, house, home } = await setup();
    const project = await house.project(home.id);

    await request(app)
      .delete(`/homes/${home.id}/projects/${project.id}`)
      .set('Authorization', auth)
      .expect(204);
    expect((await listProjects(auth, home.id)).map((p) => p.id)).not.toContain(project.id);
  });
});

describe('home summary', () => {
  it('totals spending by year and lists recent work and ageing components', async () => {
    const { auth, house, home } = await setup();
    await house.vendor(home.id);
    await house.room(home.id);
    const heater = await house.component(home.id, {
      name: 'Water heater',
      installedOn: '2015-03-12',
      expectedLifeYears: 12,
    });
    await house.component(home.id, { name: 'No dates' });
    const a = await house.project(home.id, {
      completedOn: '2024-08-29',
      costCents: 340000,
      category: 'roof_exterior',
    });
    const b = await house.project(home.id, {
      completedOn: '2026-11-14',
      costCents: 685000,
      category: 'hvac',
    });
    const c = await house.project(home.id, {
      completedOn: '2026-09-03',
      costCents: null,
      category: 'plumbing',
    });

    const res = await request(app)
      .get(`/homes/${home.id}/summary`)
      .set('Authorization', auth)
      .expect(200);
    const summary = HomeSummarySchema.parse(res.body);

    expect(summary).toMatchObject({
      totalCents: 1_025_000,
      projectCount: 3,
      componentCount: 2,
      vendorCount: 1,
      roomCount: 1,
      spendByYear: [
        { year: 2024, costCents: 340000, projectCount: 1, categories: ['roof_exterior'] },
        { year: 2026, costCents: 685000, projectCount: 2, categories: ['hvac', 'plumbing'] },
      ],
    });
    expect(summary.recentProjects.map((p) => p.id)).toEqual([b.id, c.id, a.id]);
    expect(summary.lifespans).toEqual([
      expect.objectContaining({ componentId: heater.id, expectedLifeYears: 12 }),
    ]);
  });
});
