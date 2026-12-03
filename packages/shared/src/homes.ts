import { z } from 'zod';
import { optionalInt, optionalText, requiredText } from './common.ts';
import { HomeUseSchema } from './rentals.ts';

/** What a member may do: owners also manage the household; viewers only read. */
export const ROLES = ['owner', 'editor', 'viewer'] as const;
export const RoleSchema = z.enum(ROLES, 'Choose an access level');
export type Role = z.infer<typeof RoleSchema>;

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  editor: 'Can edit',
  viewer: 'Can view',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  owner: 'Everything, including inviting people and deleting the home',
  editor: 'Log work, add components, rooms and vendors',
  viewer: 'Read-only',
};

/** A home the signed-in user belongs to, with their role in it. */
export const HomeSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  address: z.string().nullable(),
  yearBuilt: z.number().int().nullable(),
  role: RoleSchema,
  /** How it's used today, from its periods (null if none are recorded). */
  currentUse: HomeUseSchema.nullable(),
  /** It has been rented out at some point. */
  hasRental: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type Home = z.infer<typeof HomeSchema>;

const homeFields = {
  name: requiredText(120, 'Give the home a name'),
  address: optionalText(200),
  yearBuilt: optionalInt(1600, 2100),
};

export const UpdateHomeSchema = z.object(homeFields);
export type UpdateHome = z.infer<typeof UpdateHomeSchema>;
export type UpdateHomeForm = z.input<typeof UpdateHomeSchema>;

export const CreateHomeSchema = z.object({
  ...homeFields,
  /** How the creator appears to the rest of the household. */
  displayName: requiredText(80, 'Enter your name'),
});
export type CreateHome = z.infer<typeof CreateHomeSchema>;

/** The add_home tool: like CreateHomeSchema, but the name shown defaults to the one used before. */
export const AddHomeInputSchema = z.object({
  ...homeFields,
  displayName: optionalText(80),
});
export type AddHomeInput = z.infer<typeof AddHomeInputSchema>;
export type CreateHomeForm = z.input<typeof CreateHomeSchema>;

// --- Members --------------------------------------------------------------------------------

export const MemberSchema = z.object({
  id: z.number().int(),
  displayName: z.string(),
  role: RoleSchema,
  joinedAt: z.iso.datetime(),
  isYou: z.boolean(),
});
export type Member = z.infer<typeof MemberSchema>;

export const UpdateMemberSchema = z.object({ role: RoleSchema });
export type UpdateMember = z.infer<typeof UpdateMemberSchema>;
export type UpdateMemberForm = z.input<typeof UpdateMemberSchema>;

// --- Invites --------------------------------------------------------------------------------

export const INVITE_STATUSES = ['pending', 'accepted', 'revoked', 'expired'] as const;
export const InviteStatusSchema = z.enum(INVITE_STATUSES);
export type InviteStatus = z.infer<typeof InviteStatusSchema>;

export const InviteSchema = z.object({
  id: z.number().int(),
  role: RoleSchema,
  label: z.string().nullable(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  status: InviteStatusSchema,
});
export type Invite = z.infer<typeof InviteSchema>;

export const CreateInviteSchema = z.object({
  role: RoleSchema,
  /** Who it's for, e.g. "Sam" (only a note: anyone with the link can accept it). */
  label: optionalText(120),
});
export type CreateInvite = z.infer<typeof CreateInviteSchema>;
export type CreateInviteForm = z.input<typeof CreateInviteSchema>;

/** Returned once, when an invite is created: the link is never shown again. */
export const CreatedInviteSchema = z.object({
  invite: InviteSchema,
  url: z.url(),
});
export type CreatedInvite = z.infer<typeof CreatedInviteSchema>;

export const InviteTokenParamsSchema = z.object({
  token: z.string().regex(/^[\w-]{20,100}$/, 'Invalid invite link'),
});

/** GET /invites/:token: what the person opening an invite link is about to join. */
export const InvitePreviewSchema = z.object({
  homeName: z.string(),
  role: RoleSchema,
  invitedBy: z.string().nullable(),
  status: InviteStatusSchema,
  /** The home's ID when the signed-in user already belongs to it. */
  memberOfHomeId: z.number().int().nullable(),
});
export type InvitePreview = z.infer<typeof InvitePreviewSchema>;

export const AcceptInviteSchema = z.object({
  displayName: requiredText(80, 'Enter your name'),
});
export type AcceptInvite = z.infer<typeof AcceptInviteSchema>;
export type AcceptInviteForm = z.input<typeof AcceptInviteSchema>;
