import { describe, expect, it } from 'vitest';
import { AttachmentInputSchema } from './attachments.ts';

describe('AttachmentInputSchema', () => {
  it('takes a named https link, as other when no kind is given', () => {
    expect(
      AttachmentInputSchema.parse({
        name: 'Quote',
        url: 'https://drive.google.com/file/d/abc/view',
      }),
    ).toEqual({
      kind: 'other',
      name: 'Quote',
      url: 'https://drive.google.com/file/d/abc/view',
      note: null,
    });
  });

  it('needs a link, and only https', () => {
    expect(AttachmentInputSchema.safeParse({ name: 'Photo', url: '' }).success).toBe(false);
    expect(
      AttachmentInputSchema.safeParse({ name: 'Photo', url: 'http://example.com/a.jpg' }).success,
    ).toBe(false);
  });
});
