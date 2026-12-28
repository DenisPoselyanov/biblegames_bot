import { sql } from 'drizzle-orm';
import { check, index, jsonb, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import type { FriendSettings } from '../../../../contracts/api/friends';
import { createdAt, updatedAt } from './_shared';

export const socialAccounts = pgTable('social_accounts', {
  id: text('id').primaryKey(),
  owner: text('owner').notNull(),
  settings: jsonb('settings').$type<FriendSettings>().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, t => [uniqueIndex('uq_social_owner').on(t.owner)]);

export const socialEdges = pgTable('social_edges', {
  key: text('pair_key').primaryKey(),
  from: text('from_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  to: text('to_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  status: text('status').$type<'pending' | 'friends' | 'blocked'>().notNull(),
  invite: jsonb('invite').$type<{ from: string; code: string; roomId: string; expires: number }>(),
  updatedAt: updatedAt(),
}, t => [
  index('idx_social_from').on(t.from),
  index('idx_social_to').on(t.to),
  check('social_distinct', sql`${t.from} <> ${t.to}`),
  check('social_status', sql`${t.status} in ('pending', 'friends', 'blocked')`),
]);
