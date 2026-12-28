import { z } from 'zod';
import { journeyIdentity } from '../schemas/journeyTitle';

const id = z.string().uuid();
const item = z.string().min(1).max(48).regex(/^[a-z0-9-]+$/);
export const publicLook = z.object({
  background: item, sky: item, event: item, air: item, traveler: item, frame: item, badge: item,
}).strict();
export const friendSettings = z.object({
  alias: z.string().trim().min(2).max(24).regex(/^[\p{L}\p{M}\p{N} '.’_-]+$/u),
  visibility: z.enum(['basic', 'friends', 'everyone']),
  look: publicLook.nullable(),
}).strict();
export type FriendSettings = z.infer<typeof friendSettings>;
export const friendAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('list') }).strict(),
  z.object({ type: z.literal('settings'), settings: friendSettings }).strict(),
  z.object({ type: z.literal('view'), id }).strict(),
  z.object({ type: z.literal('invite'), id, code: z.string().regex(/^[A-Z0-9]{6}$/) }).strict(),
  ...(['request', 'cancel', 'accept', 'decline', 'remove', 'block', 'unblock', 'dismiss', 'revoke'] as const)
    .map(type => z.object({ type: z.literal(type), id }).strict()),
]);
export type FriendAction = z.infer<typeof friendAction>;
export const relation = z.enum(['self', 'none', 'incoming', 'outgoing', 'friends', 'blocked']);
export type Relation = z.infer<typeof relation>;
export const contact = z.object({
  id, alias: z.string(), relation,
  invitation: z.object({ code: z.string(), expires: z.number(), incoming: z.boolean() }).nullable(),
}).strict();
export type Contact = z.infer<typeof contact>;
export const playerCard = contact.extend({
  journey: journeyIdentity,
  look: publicLook.nullable(),
  medals: z.array(z.enum(['first-step', 'jonah', 'second-chance'])),
}).strict();
export type PlayerCard = z.infer<typeof playerCard>;
export const friendInbox = z.object({ id, settings: friendSettings, contacts: z.array(contact) }).strict();
export type FriendInbox = z.infer<typeof friendInbox>;
export const friendReply = z.union([
  z.object({ ok: z.literal(false), error: z.string() }),
  z.object({ ok: z.literal(true), result: z.union([friendInbox, playerCard]) }),
]);
