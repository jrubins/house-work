import { z } from 'zod';
import { requiredText } from './common.ts';

export const FIND_KINDS = ['room', 'vendor', 'component'] as const;

/** GET /homes/:homeId/find: look a room, vendor or component up by (roughly) its name. */
export const FindQuerySchema = z.object({
  kind: z.enum(FIND_KINDS, 'Choose room, vendor or component'),
  name: requiredText(120, 'Enter a name to look for'),
});
export type FindQuery = z.infer<typeof FindQuerySchema>;

export const FindResultSchema = z.object({
  matches: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      /** exact: the same name ignoring case, punctuation and words like "LLC"; close: nearly. */
      match: z.enum(['exact', 'close']),
    }),
  ),
});
export type FindResult = z.infer<typeof FindResultSchema>;
