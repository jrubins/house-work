import {
  ApiErrorSchema,
  ComponentDetailSchema,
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

async function todos(auth: string, homeId: number) {
  const res = await request(app)
    .get(`/homes/${homeId}/todos`)
    .set('Authorization', auth)
    .expect(200);
  return TodosSchema.parse(res.body);
}

const DRIVE_LINK = 'https://drive.google.com/file/d/1AbCdEfGh/view';

describe('to-dos', () => {
  it('lists components without a model number and projects without an invoice', async () => {
    const { auth, house, home } = await setup();
    const noModel = await house.component(home.id, { name: unique('Water heater') });
    const withModel = await house.component(home.id, { model: 'Performance 50' });
    const missing = await house.project(home.id);
    const linked = await house.project(home.id, { invoiceUrl: DRIVE_LINK });
    const none = await house.project(home.id, { noInvoice: true });

    const list = await todos(auth, home.id);

    expect(list.componentsWithoutModel.map((c) => c.id)).toEqual([noModel.id]);
    expect(list.componentsWithoutModel.map((c) => c.id)).not.toContain(withModel.id);
    expect(list.projectsWithoutInvoice.map((p) => p.id)).toEqual([missing.id]);
    expect(list.projectsWithoutInvoice.map((p) => p.id)).not.toContain(linked.id);
    expect(list.projectsWithoutInvoice.map((p) => p.id)).not.toContain(none.id);
  });

  it('clears when the model number is filled in', async () => {
    const { auth, house, home } = await setup();
    const heater = await house.component(home.id, { name: unique('Furnace'), make: 'Lennox' });

    const res = await request(app)
      .put(`/homes/${home.id}/components/${heater.id}/model`)
      .set('Authorization', auth)
      .send({ model: '  EL296V  ' })
      .expect(200);

    // Only the model changes.
    expect(ComponentDetailSchema.parse(res.body)).toMatchObject({
      model: 'EL296V',
      make: 'Lennox',
    });
    expect((await todos(auth, home.id)).componentsWithoutModel).toEqual([]);
  });

  it('clears when the invoice link is added, or the project is marked as having none', async () => {
    const { auth, house, home } = await setup();
    const first = await house.project(home.id, { invoiceNumber: 'A-1', costCents: 12345 });
    const second = await house.project(home.id);

    const linked = await request(app)
      .put(`/homes/${home.id}/projects/${first.id}/invoice`)
      .set('Authorization', auth)
      .send({ invoiceUrl: DRIVE_LINK })
      .expect(200);
    expect(ProjectDetailSchema.parse(linked.body)).toMatchObject({
      invoiceUrl: DRIVE_LINK,
      noInvoice: false,
      invoiceNumber: 'A-1',
      costCents: 12345,
    });

    const none = await request(app)
      .put(`/homes/${home.id}/projects/${second.id}/invoice`)
      .set('Authorization', auth)
      .send({ invoiceUrl: null, noInvoice: true })
      .expect(200);
    expect(ProjectDetailSchema.parse(none.body)).toMatchObject({
      invoiceUrl: null,
      noInvoice: true,
    });

    expect((await todos(auth, home.id)).projectsWithoutInvoice).toEqual([]);
  });

  it('treats a link as having an invoice, even if "no invoice" was also set', async () => {
    const { house, home } = await setup();
    const project = await house.project(home.id, { invoiceUrl: DRIVE_LINK, noInvoice: true });
    expect(project).toMatchObject({ invoiceUrl: DRIVE_LINK, noInvoice: false });
  });

  it("lists projects whose line items don't add up to the total", async () => {
    const { auth, house, home } = await setup();
    const off = await house.project(home.id, {
      costCents: 100000,
      noInvoice: true,
      lineItems: [{ description: 'Labor', amountCents: 90000 }],
    });
    const fine = await house.project(home.id, {
      costCents: 90000,
      noInvoice: true,
      lineItems: [{ description: 'Labor', amountCents: 90000 }],
    });
    const noLines = await house.project(home.id, { costCents: 5000, noInvoice: true });

    const { projectsWithMismatchedTotals } = await todos(auth, home.id);

    expect(projectsWithMismatchedTotals.map((t) => [t.project.id, t.lineItemsTotalCents])).toEqual([
      [off.id, 90000],
    ]);
    const ids = projectsWithMismatchedTotals.map((t) => t.project.id);
    expect(ids).not.toContain(fine.id);
    expect(ids).not.toContain(noLines.id);
  });

  it('accepts only full https links', async () => {
    const { auth, house, home } = await setup();
    const project = await house.project(home.id);
    for (const invoiceUrl of [
      'drive.google.com/file/d/1',
      'http://example.com/invoice.pdf',
      'not a link',
    ]) {
      const res = await request(app)
        .put(`/homes/${home.id}/projects/${project.id}/invoice`)
        .set('Authorization', auth)
        .send({ invoiceUrl })
        .expect(400);
      expect(ApiErrorSchema.parse(res.body).error.code).toBe('validation_error');
    }
  });

  it("can't be read or changed outside the home", async () => {
    const { house, home } = await setup();
    const project = await house.project(home.id);
    const component = await house.component(home.id);
    const stranger = await asNewUser();

    await request(app)
      .get(`/homes/${home.id}/todos`)
      .set('Authorization', stranger.auth)
      .expect(404);
    await request(app)
      .put(`/homes/${home.id}/projects/${project.id}/invoice`)
      .set('Authorization', stranger.auth)
      .send({ noInvoice: true })
      .expect(404);
    await request(app)
      .put(`/homes/${home.id}/components/${component.id}/model`)
      .set('Authorization', stranger.auth)
      .send({ model: 'X' })
      .expect(404);
  });
});
