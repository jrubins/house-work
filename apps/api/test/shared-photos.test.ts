import { ComponentDetailSchema, ComponentPhotoSchema, RoomSummarySchema } from '@app/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { asNewUser, createTestApp, unique } from './helpers.ts';
import { houseApi } from './house.ts';

const { app, db } = createTestApp();

afterAll(async () => {
  await db.close();
});

const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`;

async function setup() {
  const user = await asNewUser();
  const house = houseApi(app, user.auth);
  const home = await house.home();
  const hallway = await house.room(home.id, unique('Hallway'));
  const vent = await house.component(home.id, { name: unique('Return vent'), category: 'hvac' });
  const nest = await house.component(home.id, { name: unique('Nest'), category: 'hvac' });
  const get = async (id: number) =>
    ComponentDetailSchema.parse(
      (
        await request(app)
          .get(`/homes/${home.id}/components/${id}`)
          .set('Authorization', user.auth)
          .expect(200)
      ).body,
    );
  const rooms = async () =>
    RoomSummarySchema.array().parse(
      (
        await request(app)
          .get(`/homes/${home.id}/rooms`)
          .set('Authorization', user.auth)
          .expect(200)
      ).body,
    );
  return { ...user, house, home, hallway, vent, nest, get, rooms };
}

describe('shared photos', () => {
  it('keeps one photo for several components and a room', async () => {
    const { auth, home, hallway, vent, nest, get, rooms } = await setup();
    await request(app)
      .post(`/homes/${home.id}/components/${vent.id}/photos`)
      .set('Authorization', auth)
      .send({
        photos: [
          {
            url: drive('hall'),
            caption: 'Hallway',
            roomId: hallway.id,
            alsoComponentIds: [nest.id],
          },
        ],
      })
      .expect(201);

    const [onVent] = (await get(vent.id)).photos;
    const [onNest] = (await get(nest.id)).photos;
    expect(onVent).toMatchObject({
      component: { id: vent.id },
      alsoShows: [{ id: nest.id, name: nest.name }],
      room: { id: hallway.id, name: hallway.name },
    });
    expect(onNest?.id).toBe(onVent?.id);
    expect((await rooms()).find((r) => r.id === hallway.id)?.photos.map((p) => p.id)).toEqual([
      onVent?.id,
    ]);

    // Adding the same link to the Nest again tags rather than copies it.
    await request(app)
      .post(`/homes/${home.id}/components/${nest.id}/photos`)
      .set('Authorization', auth)
      .send({ photos: [{ url: drive('hall') }] })
      .expect(201);
    expect((await get(nest.id)).photos).toHaveLength(1);

    // Taking it off the Nest drops only the tag.
    await request(app)
      .delete(`/homes/${home.id}/components/${nest.id}/photos/${onVent?.id}`)
      .set('Authorization', auth)
      .expect(204);
    expect((await get(nest.id)).photos).toEqual([]);
    expect((await get(vent.id)).photos.map((p) => p.alsoShows)).toEqual([[]]);
  });

  it('tags an existing photo, and deletes it everywhere', async () => {
    const { auth, home, vent, nest, get } = await setup();
    const added = ComponentDetailSchema.parse(
      (
        await request(app)
          .post(`/homes/${home.id}/components/${vent.id}/photos`)
          .set('Authorization', auth)
          .send({ photos: [{ url: drive('v') }] })
          .expect(201)
      ).body,
    );
    const photo = added.photos[0];
    if (!photo) throw new Error('No photo');
    const tagged = ComponentPhotoSchema.parse(
      (
        await request(app)
          .patch(`/homes/${home.id}/photos/${photo.id}`)
          .set('Authorization', auth)
          .send({ alsoComponentIds: [nest.id], caption: 'Vent and thermostat' })
          .expect(200)
      ).body,
    );
    expect(tagged).toMatchObject({ caption: 'Vent and thermostat', kind: 'overview' });
    expect((await get(nest.id)).photos.map((p) => p.id)).toEqual([photo.id]);

    await request(app)
      .delete(`/homes/${home.id}/photos/${photo.id}`)
      .set('Authorization', auth)
      .expect(204);
    expect((await get(nest.id)).photos).toEqual([]);
    expect((await get(vent.id)).photos).toEqual([]);
  });

  it('adds photos of a room on its own', async () => {
    const { auth, home, hallway, rooms } = await setup();
    const res = await request(app)
      .post(`/homes/${home.id}/rooms/${hallway.id}/photos`)
      .set('Authorization', auth)
      .send({ photos: [{ url: drive('room'), kind: 'issue', caption: 'Water stain' }] })
      .expect(201);
    expect(ComponentPhotoSchema.array().parse(res.body)).toEqual([
      expect.objectContaining({
        component: null,
        caption: 'Water stain',
        room: { id: hallway.id, name: hallway.name },
      }),
    ]);
    expect((await rooms()).find((r) => r.id === hallway.id)?.photos).toHaveLength(1);
  });

  it('refuses tags from another home', async () => {
    const { auth, home, vent } = await setup();
    const other = await setup();
    await request(app)
      .post(`/homes/${home.id}/components/${vent.id}/photos`)
      .set('Authorization', auth)
      .send({ photos: [{ url: drive('x'), alsoComponentIds: [other.nest.id] }] })
      .expect(400);
  });
});

describe('room notes on a whole-house component', () => {
  it('keeps a note per room, shown on the component and the room', async () => {
    const { auth, house, home, hallway, get, rooms } = await setup();
    const bedroom = await house.room(home.id, unique('Bedroom'));
    const windows = await house.component(home.id, {
      name: unique('Windows'),
      category: 'roof_exterior',
    });
    const put = (body: object) =>
      request(app)
        .put(`/homes/${home.id}/components/${windows.id}/rooms`)
        .set('Authorization', auth)
        .send(body);

    await put({
      rooms: [
        { roomId: hallway.id, note: '1 fixed pane' },
        { roomId: bedroom.id, note: '2 double-hung, one painted shut' },
      ],
    }).expect(200);
    // Changing one room leaves the other.
    await put({ rooms: [{ roomId: hallway.id, note: null }] }).expect(200);

    expect((await get(windows.id)).roomNotes).toEqual([
      { room: { id: bedroom.id, name: bedroom.name }, note: '2 double-hung, one painted shut' },
    ]);
    expect((await rooms()).find((r) => r.id === bedroom.id)?.componentNotes).toEqual([
      {
        component: { id: windows.id, name: windows.name },
        note: '2 double-hung, one painted shut',
      },
    ]);
  });
});
