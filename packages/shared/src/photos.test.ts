import { describe, expect, it } from 'vitest';
import { ComponentPhotoInputSchema, sortPhotos } from './photos.ts';

describe('photos', () => {
  it('puts the nameplate first, then overview, location and issues', () => {
    const photos = [
      { id: 1, kind: 'issue' as const },
      { id: 2, kind: 'overview' as const },
      { id: 3, kind: 'nameplate' as const },
      { id: 4, kind: 'overview' as const },
    ];
    expect(sortPhotos(photos).map((p) => p.id)).toEqual([3, 2, 4, 1]);
  });

  it('needs an https link', () => {
    expect(ComponentPhotoInputSchema.safeParse({ url: '' }).success).toBe(false);
    expect(
      ComponentPhotoInputSchema.parse({ url: 'https://drive.google.com/file/d/x/view' }).kind,
    ).toBe('overview');
  });
});
