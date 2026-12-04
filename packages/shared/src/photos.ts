import { z } from 'zod';
import { IdSchema, optionalDate, optionalId, optionalText, optionalUrl } from './common.ts';

/** What a component photo shows. */
export const PHOTO_KINDS = ['nameplate', 'overview', 'location', 'issue'] as const;
export const PhotoKindSchema = z.enum(PHOTO_KINDS, 'Choose what the photo shows');
export type PhotoKind = z.infer<typeof PhotoKindSchema>;

export const PHOTO_KIND_LABELS: Record<PhotoKind, string> = {
  nameplate: 'Nameplate',
  overview: 'Overview',
  location: 'Location',
  issue: 'Issue',
};

const Ref = z.object({ id: z.number().int(), name: z.string() });

/**
 * A photo of a component or a room, kept elsewhere (a Google Drive link) and listed here. One
 * photo can show several components and a room: it belongs to one component and is tagged
 * with the others, so it's kept once.
 */
export const ComponentPhotoSchema = z.object({
  id: z.number().int(),
  kind: PhotoKindSchema,
  url: z.string(),
  caption: z.string().nullable(),
  takenOn: z.iso.date().nullable(),
  /** The component it belongs to; null for a photo of a room. */
  component: Ref.nullable(),
  /** Other components it also shows. */
  alsoShows: z.array(Ref),
  /** The room it shows, if any. */
  room: Ref.nullable(),
});
export type ComponentPhoto = z.infer<typeof ComponentPhotoSchema>;

export const ComponentPhotoInputSchema = z.object({
  kind: PhotoKindSchema.default('overview'),
  url: optionalUrl
    .refine((value) => value !== null, 'Paste the photo’s link')
    .transform((value) => value ?? ''),
  caption: optionalText(300),
  takenOn: optionalDate,
  /** The room it shows. */
  roomId: optionalId,
  /** Other components it also shows; left out, they stay as they are. */
  alsoComponentIds: z.array(IdSchema).max(20).optional(),
});
export type ComponentPhotoInput = z.infer<typeof ComponentPhotoInputSchema>;
export type ComponentPhotoInputForm = z.input<typeof ComponentPhotoInputSchema>;

/**
 * POST /homes/:homeId/components/:id/photos: one or more photos of the unit installed now. A
 * link already attached is skipped. `nameplate` fills in what was read off the nameplate.
 */
export const AddComponentPhotosInputSchema = z.object({
  photos: z.array(ComponentPhotoInputSchema).min(1, 'Add at least one photo').max(30),
  nameplate: z
    .object({
      make: optionalText(120),
      model: optionalText(120),
      serialNumber: optionalText(120),
      manufacturedOn: optionalDate,
    })
    .nullable()
    .default(null),
});
export type AddComponentPhotosInput = z.infer<typeof AddComponentPhotosInputSchema>;

/** /homes/:homeId/components/:id/photos/:photoId */
export const ComponentPhotoParamsSchema = z.object({
  homeId: z.coerce.number().int().positive(),
  id: z.coerce.number().int().positive(),
  photoId: z.coerce.number().int().positive(),
});

/** Nameplate first, then overview, location and issue; in the order added within a kind. */
export const sortPhotos = <T extends Pick<ComponentPhoto, 'kind' | 'id'>>(photos: readonly T[]) =>
  photos.toSorted(
    (a, b) => PHOTO_KINDS.indexOf(a.kind) - PHOTO_KINDS.indexOf(b.kind) || a.id - b.id,
  );

/** Nameplate fields a photo can fill in, with how they read in a note. */
export const NAMEPLATE_FIELD_LABELS = {
  make: 'Make',
  model: 'Model',
  serialNumber: 'Serial number',
  manufacturedOn: 'Manufacture date',
} as const;
export type NameplateField = keyof typeof NAMEPLATE_FIELD_LABELS;

/** A value the nameplate replaced: what it was and what it is now. */
export const NameplateChangeSchema = z.object({
  field: z.enum(['make', 'model', 'serialNumber', 'manufacturedOn']),
  previous: z.string(),
  value: z.string(),
});
export type NameplateChange = z.infer<typeof NameplateChangeSchema>;

/** /homes/:homeId/photos/:id: a photo wherever it's shown. */
export const PhotoPatchSchema = z
  .object({
    kind: PhotoKindSchema,
    caption: optionalText(300),
    takenOn: optionalDate,
    roomId: optionalId,
    alsoComponentIds: z.array(IdSchema).max(20),
  })
  .partial();
export type PhotoPatch = z.infer<typeof PhotoPatchSchema>;

/** POST /homes/:homeId/rooms/:id/photos: photos of a room, not of any one component. */
export const AddRoomPhotosInputSchema = z.object({
  photos: z
    .array(ComponentPhotoInputSchema.omit({ roomId: true }))
    .min(1, 'Add at least one photo')
    .max(30),
});
export type AddRoomPhotosInput = z.infer<typeof AddRoomPhotosInputSchema>;
