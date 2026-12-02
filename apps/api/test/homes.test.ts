import {
  ApiErrorSchema,
  CreatedInviteSchema,
  HomeSchema,
  InvitePreviewSchema,
  InviteSchema,
  MemberSchema,
} from '@app/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { asNewUser, createTestApp, unique } from './helpers.ts';
import { houseApi } from './house.ts';

const { app, db } = createTestApp();

afterAll(async () => {
  await db.close();
});

const errorCode = (body: unknown) => ApiErrorSchema.parse(body).error.code;

async function listHomes(auth: string) {
  const res = await request(app).get('/homes').set('Authorization', auth).expect(200);
  return HomeSchema.array().parse(res.body);
}

/** An owner's new home, and an invite link into it with the given role. */
async function homeWithInvite(role: 'owner' | 'editor' | 'viewer') {
  const owner = await asNewUser();
  const home = await houseApi(app, owner.auth).home();
  const res = await request(app)
    .post(`/homes/${home.id}/invites`)
    .set('Authorization', owner.auth)
    .send({ role, label: 'Sam' })
    .expect(201);
  const { invite, url } = CreatedInviteSchema.parse(res.body);
  const token = new URL(url).pathname.split('/').at(-1) ?? '';
  return { owner, home, invite, url, token };
}

async function join(auth: string, token: string, displayName = 'Sam') {
  return request(app)
    .post(`/invites/${token}/accept`)
    .set('Authorization', auth)
    .send({ displayName });
}

describe('homes', () => {
  it('creates a home owned by its creator', async () => {
    const { auth } = await asNewUser();
    const name = unique('Linden Lane');

    const res = await request(app)
      .post('/homes')
      .set('Authorization', auth)
      .send({ name: `  ${name} `, address: '', yearBuilt: '1978', displayName: 'Jo' })
      .expect(201);
    const home = HomeSchema.parse(res.body);

    expect(home).toMatchObject({ name, address: null, yearBuilt: 1978, role: 'owner' });
    expect(await listHomes(auth)).toContainEqual(home);
  });

  it('updates and deletes a home', async () => {
    const { auth } = await asNewUser();
    const home = await houseApi(app, auth).home();

    const res = await request(app)
      .put(`/homes/${home.id}`)
      .set('Authorization', auth)
      .send({ name: 'Renamed', address: '12 Linden Lane', yearBuilt: null })
      .expect(200);
    expect(HomeSchema.parse(res.body)).toMatchObject({
      name: 'Renamed',
      address: '12 Linden Lane',
    });

    await request(app).delete(`/homes/${home.id}`).set('Authorization', auth).expect(204);
    await request(app).get(`/homes/${home.id}`).set('Authorization', auth).expect(404);
  });

  it("hides other people's homes", async () => {
    const owner = await asNewUser();
    const stranger = await asNewUser();
    const home = await houseApi(app, owner.auth).home();

    expect((await listHomes(stranger.auth)).map((h) => h.id)).not.toContain(home.id);
    for (const path of [
      `/homes/${home.id}`,
      `/homes/${home.id}/members`,
      `/homes/${home.id}/projects`,
    ]) {
      const res = await request(app).get(path).set('Authorization', stranger.auth).expect(404);
      expect(errorCode(res.body)).toBe('not_found');
    }
    await request(app).delete(`/homes/${home.id}`).set('Authorization', stranger.auth).expect(404);
  });

  it('validates input', async () => {
    const { auth } = await asNewUser();
    const res = await request(app)
      .post('/homes')
      .set('Authorization', auth)
      .send({ name: '', displayName: 'Jo', yearBuilt: 'soon' })
      .expect(400);
    expect(errorCode(res.body)).toBe('validation_error');
  });
});

describe('invites', () => {
  it('lets someone join with the role the invite gives', async () => {
    const { owner, home, invite, token } = await homeWithInvite('editor');
    const guest = await asNewUser();

    const preview = await request(app)
      .get(`/invites/${token}`)
      .set('Authorization', guest.auth)
      .expect(200);
    expect(InvitePreviewSchema.parse(preview.body)).toEqual({
      homeName: home.name,
      role: 'editor',
      invitedBy: 'Owner',
      status: 'pending',
      memberOfHomeId: null,
    });

    const joined = await join(guest.auth, token, 'Sam');
    expect(joined.status).toBe(200);
    expect(HomeSchema.parse(joined.body)).toMatchObject({
      id: home.id,
      role: 'editor',
    });
    expect((await listHomes(guest.auth)).map((h) => h.id)).toContain(home.id);

    const members = await request(app)
      .get(`/homes/${home.id}/members`)
      .set('Authorization', owner.auth)
      .expect(200);
    expect(MemberSchema.array().parse(members.body)).toContainEqual(
      expect.objectContaining({ displayName: 'Sam', role: 'editor', isYou: false }),
    );

    // Used invites leave the pending list.
    const pending = await request(app)
      .get(`/homes/${home.id}/invites`)
      .set('Authorization', owner.auth)
      .expect(200);
    expect(
      InviteSchema.array()
        .parse(pending.body)
        .map((i) => i.id),
    ).not.toContain(invite.id);
  });

  it('works only once', async () => {
    const { token } = await homeWithInvite('viewer');
    const first = await asNewUser();
    const second = await asNewUser();

    await join(first.auth, token).then((res) => expect(res.status).toBe(200));
    const res = await join(second.auth, token);
    expect(res.status).toBe(410);
    expect(errorCode(res.body)).toBe('gone');
    // Opening it again as the member who used it is harmless.
    await join(first.auth, token).then((r) => expect(r.status).toBe(200));
  });

  it('stops working when revoked', async () => {
    const { owner, home, invite, token } = await homeWithInvite('viewer');
    await request(app)
      .delete(`/homes/${home.id}/invites/${invite.id}`)
      .set('Authorization', owner.auth)
      .expect(204);

    const guest = await asNewUser();
    const preview = await request(app).get(`/invites/${token}`).set('Authorization', guest.auth);
    expect(InvitePreviewSchema.parse(preview.body).status).toBe('revoked');
    expect((await join(guest.auth, token)).status).toBe(410);
  });

  it('rejects a link that was never issued', async () => {
    const guest = await asNewUser();
    const res = await request(app)
      .get('/invites/not-a-real-token-at-all-0000')
      .set('Authorization', guest.auth)
      .expect(404);
    expect(errorCode(res.body)).toBe('not_found');
  });

  it('can only be created by owners', async () => {
    const { home, token } = await homeWithInvite('editor');
    const editor = await asNewUser();
    await join(editor.auth, token);

    const res = await request(app)
      .post(`/homes/${home.id}/invites`)
      .set('Authorization', editor.auth)
      .send({ role: 'owner' })
      .expect(403);
    expect(errorCode(res.body)).toBe('forbidden');
  });
});

describe('members and roles', () => {
  it('keep viewers read-only', async () => {
    const { home, token } = await homeWithInvite('viewer');
    const viewer = await asNewUser();
    await join(viewer.auth, token);

    await request(app)
      .get(`/homes/${home.id}/projects`)
      .set('Authorization', viewer.auth)
      .expect(200);
    const res = await request(app)
      .post(`/homes/${home.id}/rooms`)
      .set('Authorization', viewer.auth)
      .send({ name: 'Kitchen' })
      .expect(403);
    expect(errorCode(res.body)).toBe('forbidden');
  });

  it('let owners change roles and remove members', async () => {
    const { owner, home, token } = await homeWithInvite('viewer');
    const guest = await asNewUser();
    await join(guest.auth, token);
    const members = MemberSchema.array().parse(
      (await request(app).get(`/homes/${home.id}/members`).set('Authorization', owner.auth)).body,
    );
    const guestMember = members.find((m) => !m.isYou);
    if (!guestMember) throw new Error('guest not listed');

    const promoted = await request(app)
      .put(`/homes/${home.id}/members/${guestMember.id}`)
      .set('Authorization', owner.auth)
      .send({ role: 'editor' })
      .expect(200);
    expect(MemberSchema.parse(promoted.body).role).toBe('editor');
    await request(app)
      .post(`/homes/${home.id}/rooms`)
      .set('Authorization', guest.auth)
      .send({ name: unique('Den') })
      .expect(201);

    await request(app)
      .delete(`/homes/${home.id}/members/${guestMember.id}`)
      .set('Authorization', owner.auth)
      .expect(204);
    await request(app).get(`/homes/${home.id}`).set('Authorization', guest.auth).expect(404);
  });

  it('always keep one owner', async () => {
    const { auth } = await asNewUser();
    const home = await houseApi(app, auth).home();
    const [me] = MemberSchema.array().parse(
      (await request(app).get(`/homes/${home.id}/members`).set('Authorization', auth)).body,
    );
    if (!me) throw new Error('owner not listed');

    const demote = await request(app)
      .put(`/homes/${home.id}/members/${me.id}`)
      .set('Authorization', auth)
      .send({ role: 'viewer' })
      .expect(409);
    expect(errorCode(demote.body)).toBe('conflict');
    await request(app)
      .delete(`/homes/${home.id}/members/${me.id}`)
      .set('Authorization', auth)
      .expect(409);
  });

  it('let members leave on their own', async () => {
    const { owner, home, token } = await homeWithInvite('editor');
    const guest = await asNewUser();
    await join(guest.auth, token);
    const members = MemberSchema.array().parse(
      (await request(app).get(`/homes/${home.id}/members`).set('Authorization', guest.auth)).body,
    );
    const me = members.find((m) => m.isYou);
    const ownerMember = members.find((m) => !m.isYou);
    if (!me || !ownerMember) throw new Error('members not listed');

    // A non-owner can't remove someone else…
    await request(app)
      .delete(`/homes/${home.id}/members/${ownerMember.id}`)
      .set('Authorization', guest.auth)
      .expect(403);
    // …but can leave.
    await request(app)
      .delete(`/homes/${home.id}/members/${me.id}`)
      .set('Authorization', guest.auth)
      .expect(204);
    expect((await listHomes(guest.auth)).map((h) => h.id)).not.toContain(home.id);
    expect((await listHomes(owner.auth)).map((h) => h.id)).toContain(home.id);
  });
});
