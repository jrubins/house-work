import type { Db } from '@app/db';
import {
  sortPhotos,
  type AddRoomPhotosInput,
  type ComponentPhoto,
  type PhotoPatch,
} from '@app/shared';
import { notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';
import { checkPhotoLinks, photosOf, roomPhotos, toPhoto, writeTags } from './photo-rows.ts';

/**
 * Photos as a whole, wherever they're shown: a photo belongs to one component (or only to a
 * room) and can be tagged with other components and a room, so one photo is kept once.
 */
export function createPhotosService(db: Db, requireAccess: RequireAccess) {
  async function find(homeId: number, id: number): Promise<ComponentPhoto> {
    const row = await photosOf(db, homeId).where({ id }).first();
    if (!row) throw notFound(`Photo ${id} not found`);
    return toPhoto(row);
  }

  return {
    async get(userId: string, homeId: number, id: number): Promise<ComponentPhoto> {
      await requireAccess(userId, homeId, 'view');
      return find(homeId, id);
    },

    /** Changes only the fields given; alsoComponentIds replaces the tags. */
    async patch(
      userId: string,
      homeId: number,
      id: number,
      changes: PhotoPatch,
    ): Promise<ComponentPhoto> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.ComponentPhoto.where({ homeId, id }).first();
      if (!row) throw notFound(`Photo ${id} not found`);
      await checkPhotoLinks(db, homeId, changes);
      const { alsoComponentIds, ...fields } = changes;
      const given = Object.fromEntries(
        Object.entries(fields).filter(([, value]) => value !== undefined),
      );
      await db.transaction(async (tx) => {
        if (Object.keys(given).length > 0) {
          await tx.orm.public.ComponentPhoto.where({ homeId, id }).update(given);
        }
        if (alsoComponentIds !== undefined) await writeTags(tx, row, alsoComponentIds);
      });
      return find(homeId, id);
    },

    /** Deletes the photo everywhere it's shown. */
    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.ComponentPhoto.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Photo ${id} not found`);
    },

    /**
     * Adds photos of a room. A link already in the home (a component's photo) is tagged with
     * the room instead of being added again. Returns the room's photos.
     */
    async addToRoom(
      userId: string,
      homeId: number,
      roomId: number,
      input: AddRoomPhotosInput,
    ): Promise<ComponentPhoto[]> {
      await requireAccess(userId, homeId, 'edit');
      const room = await db.orm.public.Room.where({ homeId, id: roomId }).first();
      if (!room) throw notFound(`Room ${roomId} not found`);
      for (const photo of input.photos) await checkPhotoLinks(db, homeId, photo);
      await db.transaction(async (tx) => {
        for (const { alsoComponentIds, ...photo } of input.photos) {
          const existing = await tx.orm.public.ComponentPhoto.where({
            homeId,
            url: photo.url,
          }).first();
          if (existing) {
            await tx.orm.public.ComponentPhoto.where({ id: existing.id }).update({ roomId });
            continue;
          }
          const created = await tx.orm.public.ComponentPhoto.create({
            homeId,
            componentId: null,
            unitId: null,
            roomId,
            ...photo,
          });
          await writeTags(tx, created, alsoComponentIds ?? []);
        }
      });
      return sortPhotos(
        (await roomPhotos(db, homeId)).filter((p) => p.roomId === roomId).map((p) => p.photo),
      );
    },
  };
}

export type PhotosService = ReturnType<typeof createPhotosService>;
