import { AttachmentSchema, ProjectDetailSchema, TodosSchema } from '@app/shared';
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
  return { ...user, house, home };
}

const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`;

describe('attachments', () => {
  it('logs a job with several files, in the order given', async () => {
    const { auth, home } = await setup();
    const res = await request(app)
      .post(`/homes/${home.id}/projects`)
      .set('Authorization', auth)
      .send({
        title: 'Heat pump',
        category: 'hvac',
        completedOn: '2025-12-10',
        attachments: [
          { kind: 'quote', name: 'Quote', url: drive('q1') },
          { kind: 'invoice', name: 'Deposit invoice', url: drive('i1') },
          { kind: 'invoice', name: 'Final invoice', url: drive('i2') },
        ],
      })
      .expect(201);
    const project = ProjectDetailSchema.parse(res.body);

    expect(project.attachments.map((a) => a.name)).toEqual([
      'Quote',
      'Deposit invoice',
      'Final invoice',
    ]);
    expect(project).toMatchObject({ hasInvoice: true, attachmentCount: 3, invoiceUrl: null });
  });

  it('adds files to a job, skipping links already attached', async () => {
    const { auth, house, home } = await setup();
    const project = await house.project(home.id);
    const url = `/homes/${home.id}/projects/${project.id}/attachments`;

    await request(app)
      .post(url)
      .set('Authorization', auth)
      .send({ attachments: [{ kind: 'photo', name: 'Before', url: drive('p1') }] })
      .expect(201);
    const res = await request(app)
      .post(url)
      .set('Authorization', auth)
      .send({
        attachments: [
          { kind: 'photo', name: 'Before (again)', url: drive('p1') },
          { kind: 'photo', name: 'After', url: drive('p2') },
        ],
      })
      .expect(201);

    expect(
      AttachmentSchema.array()
        .parse(res.body)
        .map((a) => a.name),
    ).toEqual(['Before', 'After']);
  });

  it('counts an attached invoice as the invoice on file', async () => {
    const { auth, house, home } = await setup();
    const project = await house.project(home.id);
    const todos = async () =>
      TodosSchema.parse(
        (await request(app).get(`/homes/${home.id}/todos`).set('Authorization', auth)).body,
      ).projectsWithoutInvoice.map((p) => p.id);

    expect(await todos()).toContain(project.id);
    await request(app)
      .post(`/homes/${home.id}/projects/${project.id}/attachments`)
      .set('Authorization', auth)
      .send({ attachments: [{ kind: 'invoice', name: 'Invoice', url: drive('i9') }] })
      .expect(201);
    expect(await todos()).not.toContain(project.id);
  });

  it('corrects and removes an attachment', async () => {
    const { auth, house, home } = await setup();
    const project = await house.project(home.id);
    const base = `/homes/${home.id}/projects/${project.id}/attachments`;
    const [added] = AttachmentSchema.array().parse(
      (
        await request(app)
          .post(base)
          .set('Authorization', auth)
          .send({ attachments: [{ name: 'Scan', url: drive('s1') }] })
      ).body,
    );

    const res = await request(app)
      .put(`${base}/${added?.id}`)
      .set('Authorization', auth)
      .send({ kind: 'receipt', name: 'Card receipt', url: drive('s1'), note: 'Amex' })
      .expect(200);
    expect(AttachmentSchema.parse(res.body)).toMatchObject({ kind: 'receipt', note: 'Amex' });

    await request(app).delete(`${base}/${added?.id}`).set('Authorization', auth).expect(204);
    const after = await request(app).get(base).set('Authorization', auth).expect(200);
    expect(AttachmentSchema.array().parse(after.body)).toEqual([]);
  });

  it('needs an https link, and stays inside the home', async () => {
    const { auth, house, home } = await setup();
    const project = await house.project(home.id);
    const base = `/homes/${home.id}/projects/${project.id}/attachments`;

    await request(app)
      .post(base)
      .set('Authorization', auth)
      .send({ attachments: [{ name: 'Photo', url: 'http://example.com/a.jpg' }] })
      .expect(400);

    const stranger = await asNewUser();
    await request(app).get(base).set('Authorization', stranger.auth).expect(404);
    const other = await setup();
    await request(app)
      .post(`/homes/${other.home.id}/projects/${project.id}/attachments`)
      .set('Authorization', other.auth)
      .send({ attachments: [{ name: 'Photo', url: drive('x') }] })
      .expect(404);
  });
});
