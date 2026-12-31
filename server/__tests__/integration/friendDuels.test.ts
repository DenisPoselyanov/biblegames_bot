import { afterEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { DUEL_HOURS, DUEL_QUESTIONS, duelList, duelView, type DuelAction } from '../../../contracts/api/duels';
import type { Question } from '../../../src/types/index';
import { createTestDatabase, type TestDatabase } from '../../infrastructure/database/testing';
import { sqlFriends } from '../../infrastructure/database/repositories/friends';
import { createCompetition } from '../../services/competitionService';
import { createDuelService, MAX_OPEN_DUELS } from '../../services/duelService';

let tdb: TestDatabase | undefined;
afterEach(async () => { await tdb?.close(); tdb = undefined; });

const HOUR = 3_600_000;
const bank = (themeId: string | null): Question[] => Array.from({ length: themeId === 'poor' ? 4 : DUEL_QUESTIONS }, (_, i) => ({
  id: 'q' + i, themeId: themeId ?? 'any', difficulty: 'youth', text: 'Питання ' + i, options: ['а', 'б', 'в', 'г'], correctIndex: i % 4,
  explanationShort: 'Пояснення ' + i, reference: 'Івана 3:16',
}));

async function setup() {
  tdb = await createTestDatabase();
  const friends = sqlFriends(tdb.db);
  let now = Date.parse('2026-12-30T10:00:00Z');
  const heard: string[] = [];
  const competition = createCompetition(tdb.db, () => new Date(now));
  const service = createDuelService(tdb.db, friends, async themeId => bank(themeId),
    (owner, event) => { if (event) heard.push(owner + ':' + event); }, competition, () => now);
  const ids: Record<string, string> = {};
  for (const owner of ['anna', 'ben', 'eve']) {
    const account = await friends.account(owner);
    ids[owner] = account.id;
    await friends.save(account.id, { ...account.settings, compete: true });
  }
  const befriend = (a: string, b: string, status: 'friends' | 'blocked' = 'friends') =>
    friends.change(ids[a], ids[b], () => ({ from: ids[a], to: ids[b], status }));
  await befriend('anna', 'ben');
  const view = async (owner: string, action: DuelAction) => duelView.parse(await service.perform(owner, action));
  const list = async (owner: string) => duelList.parse(await service.perform(owner, { type: 'list' }));
  /** Answers every question, the first `right` of them correctly. */
  const play = async (owner: string, id: string, right: number) => {
    let last = await view(owner, { type: 'open', id });
    for (let index = 0; index < DUEL_QUESTIONS; index++) {
      last = await view(owner, { type: 'answer', id, index, choice: (index % 4 + (index < right ? 0 : 1)) % 4 });
    }
    return last;
  };
  return { db: tdb, friends, competition, service, ids, heard, befriend, view, list, play, wait: (ms: number) => { now += ms; } };
}

describe('friend duels', () => {
  it('hides the challenger’s result until both have played, then counts it once', async () => {
    const { ids, heard, view, list, play, competition } = await setup();
    const started = await view('anna', { type: 'start', rivalId: ids.ben, themeId: null });
    expect(started).toMatchObject({ state: 'play', mine: true, answered: 0 });
    expect(started.questions).toEqual([{ text: 'Питання 0', options: ['а', 'б', 'в', 'г'] }]);
    // Not visible to the rival yet, and a second start resumes the same duel.
    expect((await list('ben')).duels).toEqual([]);
    await expect(view('ben', { type: 'open', id: started.id })).rejects.toThrow('не знайдено');
    expect((await view('anna', { type: 'start', rivalId: ids.ben, themeId: 'x' })).id).toBe(started.id);

    expect(await play('anna', started.id, 7)).toMatchObject({ state: 'wait', score: 7, rivalScore: null });
    expect(heard).toEqual(['ben:duel']);
    await expect(view('anna', { type: 'start', rivalId: ids.ben, themeId: null })).rejects.toThrow('вже викликали');

    const [incoming] = (await list('ben')).duels;
    expect(incoming).toMatchObject({ state: 'play', mine: false, score: null, rivalScore: null });
    const midway = await view('ben', { type: 'answer', id: started.id, index: 0, choice: 1 });
    expect(midway.questions).toHaveLength(2);
    expect(midway.questions[0]).toMatchObject({ choice: 1, correctIndex: 0, reference: 'Івана 3:16' });
    expect(JSON.stringify(midway)).not.toContain('rivalChoice');
    expect(midway.questions[1].correctIndex).toBeUndefined();
    // A repeat keeps the first answer; skipping ahead is refused.
    expect((await view('ben', { type: 'answer', id: started.id, index: 0, choice: 0 })).questions[0].choice).toBe(1);
    await expect(view('ben', { type: 'answer', id: started.id, index: 5, choice: 0 })).rejects.toThrow('Оновіть');

    const end = await play('ben', started.id, 10);
    expect(end).toMatchObject({ state: 'won', score: 9, rivalScore: 7, tally: { won: 1, lost: 0, drawn: 0 } });
    expect(end.questions[9].rivalChoice).toBeDefined();
    expect(heard).toEqual(['ben:duel', 'anna:duel_done']);
    expect((await list('anna')).tallies).toEqual([{ rivalId: ids.ben, won: 0, lost: 1, drawn: 0 }]);
    await play('ben', started.id, 10);
    const { rows } = await competition.view(ids.ben);
    expect(rows.map(r => [r.self, r.scores.games])).toEqual([[true, 40], [false, 30]]);
  });

  it('expires after 48 hours without a winner and allows a new one', async () => {
    const { ids, view, list, play, wait, competition } = await setup();
    const { id } = await view('anna', { type: 'start', rivalId: ids.ben, themeId: null });
    await play('anna', id, 5);
    wait(DUEL_HOURS * HOUR + 1);
    await expect(view('ben', { type: 'answer', id, index: 0, choice: 0 })).rejects.toThrow('Час на відповідь');
    expect((await list('ben')).duels[0]).toMatchObject({ state: 'expired', rivalScore: null });
    expect((await list('anna')).tallies[0]).toMatchObject({ won: 0, lost: 0, drawn: 0 });
    expect((await competition.view(ids.anna)).rows[0].scores.games).toBe(0);
    expect((await view('anna', { type: 'start', rivalId: ids.ben, themeId: null })).id).not.toBe(id);
  });

  it('is for friends only and closes when they part', async () => {
    const { ids, view, list, play, befriend } = await setup();
    await expect(view('anna', { type: 'start', rivalId: ids.eve, themeId: null })).rejects.toThrow('лише друзям');
    await expect(view('anna', { type: 'start', rivalId: ids.ben, themeId: 'poor' })).rejects.toThrow('замало питань');
    const { id } = await view('anna', { type: 'start', rivalId: ids.ben, themeId: null });
    await play('anna', id, 5);
    await expect(view('eve', { type: 'open', id })).rejects.toThrow('не знайдено');
    await befriend('ben', 'anna', 'blocked');
    await expect(view('ben', { type: 'answer', id, index: 0, choice: 0 })).rejects.toThrow('лише друзям');
    expect((await list('anna')).duels).toEqual([]);
  });

  it('can be dropped only before the rival starts', async () => {
    const { ids, view, service, play } = await setup();
    const first = await view('anna', { type: 'start', rivalId: ids.ben, themeId: null });
    await play('anna', first.id, 5);
    expect(duelList.parse(await service.perform('ben', { type: 'drop', id: first.id })).duels).toEqual([]);
    const second = await view('anna', { type: 'start', rivalId: ids.ben, themeId: null });
    await play('anna', second.id, 5);
    await view('ben', { type: 'answer', id: second.id, index: 0, choice: 0 });
    await expect(service.perform('ben', { type: 'drop', id: second.id })).rejects.toThrow('уже почалася');
  });

  it('creates one duel for simultaneous taps and limits open ones', async () => {
    const { db, friends, ids, view } = await setup();
    const same = await Promise.all([1, 2].map(() => view('anna', { type: 'start', rivalId: ids.ben, themeId: null })));
    expect(new Set(same.map(d => d.id)).size).toBe(1);
    for (let i = 1; i <= MAX_OPEN_DUELS; i++) {
      const other = await friends.account('f' + i);
      await friends.change(ids.anna, other.id, () => ({ from: ids.anna, to: other.id, status: 'friends' }));
      const attempt = view('anna', { type: 'start', rivalId: other.id, themeId: null });
      if (i < MAX_OPEN_DUELS) await attempt; else await expect(attempt).rejects.toThrow('Забагато');
    }
    const { rows } = await db.raw.execute<{ n: number }>(sql`select count(*)::int as n from duels`);
    expect(rows[0].n).toBe(MAX_OPEN_DUELS);
  });
});
