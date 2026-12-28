/**
 * Weekly competition between friends (docs/FRIEND_RATINGS.md).
 *
 * Only actions the server itself verified reach the journal, and only for players
 * who switched participation on. A finished week is judged lazily — there is no
 * worker — and `friendService` judges it before any change to a friend circle.
 */
import { and, eq, inArray, lt, or } from 'drizzle-orm';
import {
  awardsFrom, honorsFrom, nomination, nominationIds, type RatingView, type Trophy,
} from '../../contracts/schemas/competition';
import {
  gamePoints, placeIn, weekEnd, weekOf, weekScores, type EventCategory, type GameResult,
} from '../domains/social/scoring';
import type { Database } from '../infrastructure/database/client';
import { scoreEvents, socialAccounts, socialEdges, trophyGrants } from '../infrastructure/database/schema/social';

const CLOSED = 'closed';

export function createCompetition(db: Database, now: () => Date = () => new Date()) {
  async function byOwner(owner: string) {
    const [row] = await db.select().from(socialAccounts).where(eq(socialAccounts.owner, owner));
    return row;
  }

  async function friendsOf(id: string): Promise<string[]> {
    const rows = await db.select().from(socialEdges).where(and(
      eq(socialEdges.status, 'friends'), or(eq(socialEdges.from, id), eq(socialEdges.to, id))));
    return rows.map(edge => edge.from === id ? edge.to : edge.from);
  }

  async function scoresFor(week: string, ids: string[]) {
    const rows = await db.select().from(scoreEvents)
      .where(and(eq(scoreEvents.week, week), inArray(scoreEvents.accountId, ids)));
    return new Map(ids.map(id => [id, weekScores(rows.filter(r => r.accountId === id)
      .map(r => ({ category: r.category, points: r.points, at: r.createdAt })))]));
  }

  async function add(accountId: string, category: EventCategory, sourceKey: string, points: number) {
    const at = now();
    await db.insert(scoreEvents)
      .values({ accountId, category, sourceKey, points, week: weekOf(at), createdAt: at.toISOString() })
      .onConflictDoNothing();
  }

  async function record(owner: string, category: EventCategory, sourceKey: string, points: number) {
    const account = await byOwner(owner);
    if (account?.settings.compete) await add(account.id, category, sourceKey, points);
  }

  async function settle(id: string) {
    const current = weekOf(now());
    const played = await db.selectDistinct({ week: scoreEvents.week }).from(scoreEvents)
      .where(and(eq(scoreEvents.accountId, id), lt(scoreEvents.week, current)));
    if (!played.length) return;
    const closed = await db.select({ week: trophyGrants.week }).from(trophyGrants)
      .where(and(eq(trophyGrants.accountId, id), eq(trophyGrants.category, CLOSED)));
    const done = new Set(closed.map(row => row.week));
    const open = played.map(row => row.week).filter(week => !done.has(week));
    if (!open.length) return;
    const circle = await friendsOf(id);
    for (const week of open) {
      const scores = await scoresFor(week, [id, ...circle]);
      const mine = scores.get(id)!;
      const others = circle.map(other => scores.get(other)!);
      const cups = nominationIds.flatMap(category => {
        const place = placeIn(category, mine, others);
        return place ? [{ accountId: id, week, category: category as string, place }] : [];
      });
      await db.insert(trophyGrants)
        .values([...cups, { accountId: id, week, category: CLOSED, place: 0 }])
        .onConflictDoNothing();
    }
  }

  async function cups(id: string): Promise<Trophy[]> {
    await settle(id);
    const rows = await db.select().from(trophyGrants).where(eq(trophyGrants.accountId, id));
    const counted = new Map<string, Trophy>();
    for (const row of rows) {
      const category = nomination.safeParse(row.category);
      if (!category.success) continue;
      const key = row.category + row.place;
      const count = (counted.get(key)?.count ?? 0) + 1;
      counted.set(key, { category: category.data, place: row.place, count });
    }
    return [...counted.values()].sort((a, b) =>
      nominationIds.indexOf(a.category) - nominationIds.indexOf(b.category) || a.place - b.place);
  }

  return {
    settle,
    cups,
    lessonCompleted: (owner: string, lessonId: string) => record(owner, 'lessons', 'l:' + lessonId, 100),
    correctAnswer: (owner: string, questionId: string) => record(owner, 'practice', 'q:' + questionId, 10),

    async gameFinished(game: GameResult) {
      for (const { owner, points } of gamePoints(game)) {
        const account = await byOwner(owner);
        if (!account?.settings.compete) continue;
        const friends = await friendsOf(account.id);
        if (!friends.length) continue;
        const rivals = await db.select({ owner: socialAccounts.owner }).from(socialAccounts)
          .where(inArray(socialAccounts.id, friends));
        const present = new Set(game.players.filter(p => p.score > 0).map(p => p.owner));
        if (rivals.some(friend => present.has(friend.owner))) {
          await add(account.id, 'games', 'g:' + game.id, points);
        }
      }
    },

    async view(id: string): Promise<RatingView> {
      const trophies = await cups(id);
      const circle = await friendsOf(id);
      const people = await db.select().from(socialAccounts).where(inArray(socialAccounts.id, [id, ...circle]));
      const me = people.find(p => p.id === id)!;
      const shown = people.filter(p => p.id === id || p.settings.compete);
      const week = weekOf(now());
      const scores = await scoresFor(week, shown.map(p => p.id));
      const earned = awardsFrom(trophies).map(a => a.id);
      return {
        week,
        endsAt: weekEnd(week),
        compete: Boolean(me.settings.compete),
        rows: shown.map(p => ({ id: p.id, alias: p.settings.alias, self: p.id === id, scores: scores.get(p.id)! }))
          .sort((a, b) => b.scores.total - a.scores.total || a.alias.localeCompare(b.alias, 'uk')),
        trophies,
        showcase: (me.settings.showcase ?? []).filter(award => earned.includes(award)),
        honor: honorsFrom(trophies).find(title => title === me.settings.honor) ?? null,
      };
    },
  };
}
export type Competition = ReturnType<typeof createCompetition>;
