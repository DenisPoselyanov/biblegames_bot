import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { awardsFrom, honorsFrom } from '../../../../contracts/schemas/competition';
import { sqlFriends } from '../../../infrastructure/database/repositories/friends';
import { createSqlLearningRepositories } from '../../../infrastructure/database/repositories/learning';
import { createTestDatabase, type TestDatabase } from '../../../infrastructure/database/testing';
import { createCompetition } from '../../../services/competitionService';
import { createFriendService } from '../../../services/friendService';
import { gamePoints, placeIn, weekEnd, weekOf, weekScores, type ScoreEvent } from '../scoring';

const game = (players: Array<[string, number]>, extra = {}) => ({
  id: 'room', questions: 10, custom: false,
  players: players.map(([owner, score]) => ({ owner, score })), ...extra,
});

describe('weekly scoring rules', () => {
  it('starts a week on Monday 00:00 UTC', () => {
    expect(weekOf(new Date('2026-12-27T23:59:59Z'))).toBe('2026-12-21');
    expect(weekOf(new Date('2026-12-28T00:00:00Z'))).toBe('2026-12-28');
    expect(weekEnd('2026-12-28')).toBe(Date.parse('2027-01-04T00:00:00Z'));
  });

  it('applies the weekly caps and counts three games a day', () => {
    const at = '2026-12-28T10:00:00Z';
    const events: ScoreEvent[] = [
      ...Array.from({ length: 8 }, () => ({ category: 'lessons' as const, points: 100, at })),
      ...Array.from({ length: 4 }, () => ({ category: 'games' as const, points: 40, at })),
      { category: 'practice', points: 10, at: '2026-12-29T10:00:00Z' },
    ];
    expect(weekScores(events)).toEqual({ lessons: 700, practice: 10, games: 120, days: 40, total: 870 });
  });

  it('gives a cup only when three people scored, sharing tied places', () => {
    const s = (games: number) => ({ games, lessons: 0, practice: 0, days: 0, total: games });
    expect(placeIn('games', s(40), [s(30), s(0)])).toBeNull();
    expect(placeIn('games', s(30), [s(40), s(30)])).toBe(2);
    expect(placeIn('games', s(10), [s(40), s(30), s(20)])).toBeNull();
  });

  it('rates only long bank games with two scoring accounts', () => {
    expect(gamePoints(game([['a', 900], ['b', 500], ['idle', 0]])))
      .toEqual([{ owner: 'a', points: 40 }, { owner: 'b', points: 30 }]);
    expect(gamePoints(game([['a', 900], ['a', 500]]))).toEqual([]);
    expect(gamePoints(game([['a', 9], ['b', 5]], { questions: 9 }))).toEqual([]);
    expect(gamePoints(game([['a', 9], ['b', 5]], { custom: true }))).toEqual([]);
  });

  it('derives series badges and titles from golds', () => {
    const trophies = [{ category: 'games' as const, place: 1, count: 5 }];
    expect(awardsFrom(trophies).map(a => a.id)).toEqual(['cup-games-1', 'series-games-5']);
    expect(honorsFrom(trophies)).toEqual(['Чемпіон']);
  });
});

describe('competition storage', () => {
  let tdb: TestDatabase;
  let now = new Date('2026-12-28T10:00:00Z');
  beforeAll(async () => { tdb = await createTestDatabase(); });
  afterAll(async () => { await tdb.close(); });

  async function circle() {
    const competition = createCompetition(tdb.db, () => now);
    const service = createFriendService(sqlFriends(tdb.db), createSqlLearningRepositories(tdb.db),
      () => undefined, () => undefined, competition);
    const store = sqlFriends(tdb.db);
    const owners = ['me', 'ann', 'bob'];
    const ids = await Promise.all(owners.map(async owner => (await store.account(owner)).id));
    for (const i of [1, 2]) {
      await service.perform(owners[0], { type: 'request', id: ids[i] });
      await service.perform(owners[i], { type: 'accept', id: ids[0] });
    }
    return { competition, service, ids };
  }

  it('records after opting in, judges the week once and keeps the cups', async () => {
    const { competition, service, ids } = await circle();
    await competition.lessonCompleted('me', 'before-joining');
    for (const owner of ['me', 'ann', 'bob']) await service.perform(owner, { type: 'compete', on: true });

    await competition.lessonCompleted('me', 'jonah-1');
    await competition.lessonCompleted('me', 'jonah-1');
    await competition.correctAnswer('ann', 'q1');
    await competition.correctAnswer('bob', 'q1');
    await competition.gameFinished(game([['me', 500], ['ann', 900]]));

    const open = await competition.view(ids[0]);
    expect(open.rows.find(r => r.self)?.scores).toMatchObject({ lessons: 100, games: 30, total: 150 });
    expect(open.trophies).toEqual([]);

    now = new Date('2027-01-04T00:00:00Z');
    // Removing a friend after the week ended cannot change who was beaten.
    await service.perform('me', { type: 'remove', id: ids[2] });
    const judged = await competition.view(ids[0]);
    expect(judged.trophies).toContainEqual({ category: 'total', place: 1, count: 1 });
    expect(judged.rows.every(r => r.scores.total === 0)).toBe(true);
    expect(await competition.cups(ids[0])).toEqual(judged.trophies);

    await expect(service.perform('me', { type: 'showcase', awards: ['cup-games-1'], honor: null }))
      .rejects.toThrow('не здобуто');
    await service.perform('me', { type: 'showcase', awards: ['cup-total-1'], honor: null });
    await expect(service.perform('ann', { type: 'view', id: ids[0] })).resolves.toMatchObject({ awards: [] });
    await service.perform('me', { type: 'settings',
      settings: { alias: 'Денис', visibility: 'friends', look: null } });
    await expect(service.perform('ann', { type: 'view', id: ids[0] }))
      .resolves.toMatchObject({ awards: [{ id: 'cup-total-1' }] });
    await expect(service.perform('me', { type: 'rating' })).resolves.toMatchObject({ compete: true });
  });
});
