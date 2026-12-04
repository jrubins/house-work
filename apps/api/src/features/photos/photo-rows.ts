import type { Db } from '@app/db';
import { PhotoKindSchema, type ComponentPhoto } from '@app/shared';
import { invalidReference } from '../../lib/http-error.ts';

type Tx = Pick<Db, 'orm'>;
type Ref = { id: number; name: string };

type PhotoRow = {
  id: number;
  kind: string;
  url: string;
  caption: string | null;
  takenOn: string | null;
  component: Ref | null;
  room: Ref | null;
  tags: { component: Ref | null }[];
};

export const toPhoto = (row: PhotoRow): ComponentPhoto => ({
  id: row.id,
  kind: PhotoKindSchema.parse(row.kind),
  url: row.url,
  caption: row.caption,
  takenOn: row.takenOn,
  component: row.component ? { id: row.component.id, name: row.component.name } : null,
  alsoShows: row.tags
    .flatMap((tag) => (tag.component ? [{ id: tag.component.id, name: tag.component.name }] : []))
    .toSorted((a, b) => a.name.localeCompare(b.name)),
  room: row.room ? { id: row.room.id, name: row.room.name } : null,
});

/** A home's photos with the component they belong to, their room and their tags. */
export const photosOf = (db: Tx, homeId: number) =>
  db.orm.public.ComponentPhoto.where({ homeId })
    .include('component', (component) => component.select('id', 'name'))
    .include('room', (room) => room.select('id', 'name'))
    .include('tags', (tags) =>
      tags.select('id').include('component', (component) => component.select('id', 'name')),
    );

/**
 * What a component's page shows: photos of the unit installed now, and photos it's tagged in.
 * Archived units' photos are separate (their unitId is set).
 */
export async function componentPhotos(db: Tx, homeId: number, componentId: number) {
  const tagged = (
    await db.orm.public.ComponentPhotoTag.where({ componentId }).select('photoId').all()
  ).map((t) => t.photoId);
  const own = await photosOf(db, homeId).where({ componentId }).all();
  const shared =
    tagged.length > 0
      ? await photosOf(db, homeId)
          .where((p) => p.id.in(tagged))
          .all()
      : [];
  const rows = [...own, ...shared.map((row) => ({ ...row, unitId: null }))];
  return rows.map((row) => ({ ...toPhoto(row), unitId: row.unitId }));
}

/** Photos showing any room, with which. */
export async function roomPhotos(db: Tx, homeId: number) {
  const rows = await photosOf(db, homeId)
    .where((p) => p.roomId.isNotNull())
    .all();
  return rows.map((row) => ({ roomId: row.roomId, photo: toPhoto(row) }));
}

/** Checks that a room and the components a photo is tagged with are in the home. */
export async function checkPhotoLinks(
  db: Tx,
  homeId: number,
  links: { roomId?: number | null; alsoComponentIds?: number[] },
) {
  if (links.roomId) {
    const room = await db.orm.public.Room.where({ homeId, id: links.roomId }).first();
    if (!room) throw invalidReference(`Room ${links.roomId} not found in this home`);
  }
  const ids = links.alsoComponentIds ?? [];
  if (ids.length > 0) {
    const found = await db.orm.public.Component.where({ homeId })
      .where((c) => c.id.in(ids))
      .select('id')
      .all();
    const missing = ids.filter((id) => !found.some((c) => c.id === id));
    if (missing.length > 0) {
      throw invalidReference(`Component ${missing.join(', ')} not found in this home`);
    }
  }
}

/** Replaces the components a photo is also tagged with (never the one it belongs to). */
export async function writeTags(
  db: Tx,
  photo: { id: number; componentId: number | null },
  componentIds: number[],
) {
  await db.orm.public.ComponentPhotoTag.where({ photoId: photo.id }).deleteAll();
  for (const componentId of new Set(componentIds)) {
    if (componentId === photo.componentId) continue;
    await db.orm.public.ComponentPhotoTag.create({ photoId: photo.id, componentId });
  }
}
