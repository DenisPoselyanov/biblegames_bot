import { sql } from 'drizzle-orm';
import { check, index, integer, jsonb, pgTable, primaryKey, text, uniqueIndex } from 'drizzle-orm/pg-core';
import type { StoredSettings } from '../../../../contracts/api/friends';
import { createdAt, tstz, updatedAt } from './_shared';

export const socialAccounts = pgTable('social_accounts', {
  id: text('id').primaryKey(),
  owner: text('owner').notNull(),
  settings: jsonb('settings').$type<StoredSettings>().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, t => [uniqueIndex('uq_social_owner').on(t.owner)]);

export const socialEdges = pgTable('social_edges', {
  key: text('pair_key').primaryKey(),
  from: text('from_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  to: text('to_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  status: text('status').$type<'pending' | 'friends' | 'blocked'>().notNull(),
  invite: jsonb('invite').$type<{ from: string; code: string; roomId: string; expires: number } | { name: string }>(),
  updatedAt: updatedAt(),
}, t => [
  index('idx_social_from').on(t.from),
  index('idx_social_to').on(t.to),
  check('social_distinct', sql`${t.from} <> ${t.to}`),
  check('social_status', sql`${t.status} in ('pending', 'friends', 'blocked')`),
]);

/** Server-verified actions of players who joined the weekly competition. */
export const scoreEvents = pgTable('score_events', {
  accountId: text('account_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  week: text('week').notNull(),
  /** Makes one action count once a week: `l:<lesson>`, `q:<question>`, `g:<room>`. */
  sourceKey: text('source_key').notNull(),
  category: text('category').$type<'lessons' | 'practice' | 'games'>().notNull(),
  points: integer('points').notNull(),
  createdAt: createdAt(),
}, t => [
  primaryKey({ columns: [t.accountId, t.week, t.sourceKey] }),
  check('score_category', sql`${t.category} in ('lessons', 'practice', 'games')`),
]);

/** Cups of finished weeks. `category = 'closed'` marks a week as already judged. */
export const trophyGrants = pgTable('trophy_grants', {
  accountId: text('account_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  week: text('week').notNull(),
  category: text('category').notNull(),
  place: integer('place').notNull(),
  createdAt: createdAt(),
}, t => [primaryKey({ columns: [t.accountId, t.week, t.category] })]);

export interface StoredDuelQuestion {
  id: string; text: string; options: string[]; correctIndex: number; explanation?: string; reference?: string;
}

/** Duels between friends. Questions are copied in, so both play the same text even after an edit. */
export const duels = pgTable('duels', {
  id: text('id').primaryKey(),
  from: text('from_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  to: text('to_id').notNull().references(() => socialAccounts.id, { onDelete: 'cascade' }),
  /** Null for random questions. */
  themeId: text('theme_id'),
  questions: jsonb('questions').$type<StoredDuelQuestion[]>().notNull(),
  fromAnswers: jsonb('from_answers').$type<number[]>().notNull().default([]),
  toAnswers: jsonb('to_answers').$type<number[]>().notNull().default([]),
  /** Set when the challenger has played: only then does the rival see the duel. */
  expiresAt: tstz('expires_at'),
  finishedAt: tstz('finished_at'),
  fromScore: integer('from_score'),
  toScore: integer('to_score'),
  createdAt: createdAt(),
}, t => [
  index('idx_duels_from').on(t.from, t.createdAt),
  index('idx_duels_to').on(t.to, t.createdAt),
  check('duel_distinct', sql`${t.from} <> ${t.to}`),
]);
