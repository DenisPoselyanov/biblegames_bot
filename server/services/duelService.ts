/**
 * Asynchronous duels between friends (docs/SOCIAL_INTERACTIONS.md §3).
 * The server picks and grades the questions; the rival's result stays hidden
 * until both have played. An unanswered duel expires by itself: no worker.
 */
import { randomUUID } from 'node:crypto';
import { and, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import {
  DUEL_HOURS, DUEL_QUESTIONS, type DuelAction, type DuelList, type DuelState, type DuelSummary, type DuelTally, type DuelView,
} from '../../contracts/api/duels';
import type { Question } from '../../src/types/index';
import type { Database } from '../infrastructure/database/client';
import { duels, socialAccounts as people, type StoredDuelQuestion } from '../infrastructure/database/schema/social';
import type { Competition } from './competitionService';
import { SocialError, type FriendStore, type SocialAccount } from './friendService';

export const MAX_OPEN_DUELS = 10;
const SHOWN = 30;
type Duel = typeof duels.$inferSelect;
export type DuelEvent = 'duel' | 'duel_done';

function store(q: Question): StoredDuelQuestion {
  return { id: q.id, text: q.text, options: q.options, correctIndex: q.correctIndex,
    ...(q.explanationShort ? { explanation: q.explanationShort } : {}), ...(q.reference ? { reference: q.reference } : {}) };
}

const scoreOf = (questions: StoredDuelQuestion[], answers: number[]) =>
  answers.filter((choice, i) => choice === questions[i].correctIndex).length;

export function createDuelService(db: Database, friends: Pick<FriendStore, 'account' | 'find' | 'edge'>,
  /** Up to `count` random published questions; every theme when `themeId` is null. */
  pick: (themeId: string | null, count: number) => Promise<Question[]>,
  notify: (owner: string, event?: DuelEvent) => void,
  competition?: Pick<Competition, 'gameFinished'>, now: () => number = Date.now) {

  async function friend(me: SocialAccount, id: string) {
    const other = await friends.find(id);
    if (!other || (await friends.edge(me.id, id))?.status !== 'friends') throw new SocialError('Дуель доступна лише друзям.');
    return other;
  }

  function summary(me: string, duel: Duel, alias: string): DuelSummary {
    const mine = duel.from === me;
    const own = mine ? duel.fromAnswers : duel.toAnswers;
    const done = own.length === DUEL_QUESTIONS;
    const expires = duel.expiresAt ? Date.parse(duel.expiresAt) : null;
    const [score, rivalScore] = mine ? [duel.fromScore, duel.toScore] : [duel.toScore, duel.fromScore];
    let state: DuelState = done ? 'wait' : 'play';
    if (duel.finishedAt) state = score! > rivalScore! ? 'won' : score! < rivalScore! ? 'lost' : 'draw';
    else if (expires !== null && expires <= now()) state = 'expired';
    return { id: duel.id, rivalId: mine ? duel.to : duel.from, alias, themeId: duel.themeId, state, mine, expires,
      answered: own.length, score: done ? scoreOf(duel.questions, own) : null,
      rivalScore: duel.finishedAt ? rivalScore : null,
      droppable: !duel.finishedAt && duel.toAnswers.length === 0 };
  }

  async function tallies(me: string, rivals: string[]): Promise<DuelTally[]> {
    if (!rivals.length) return [];
    const rows = await db.select({ from: duels.from, to: duels.to, fromScore: duels.fromScore, toScore: duels.toScore })
      .from(duels).where(and(isNotNull(duels.finishedAt), or(
        and(eq(duels.from, me), inArray(duels.to, rivals)), and(eq(duels.to, me), inArray(duels.from, rivals)))));
    return rivals.map(rivalId => {
      const diffs = rows.filter(r => r.from === rivalId || r.to === rivalId)
        .map(r => (r.fromScore! - r.toScore!) * (r.from === me ? 1 : -1));
      return { rivalId, won: diffs.filter(d => d > 0).length, lost: diffs.filter(d => d < 0).length, drawn: diffs.filter(d => d === 0).length };
    });
  }

  async function view(me: SocialAccount, duel: Duel, rival: SocialAccount): Promise<DuelView> {
    const base = summary(me.id, duel, rival.settings.alias);
    const [own, other] = base.mine ? [duel.fromAnswers, duel.toAnswers] : [duel.toAnswers, duel.fromAnswers];
    const shown = duel.questions.slice(0, base.state === 'play' ? own.length + 1 : own.length);
    return { ...base, tally: (await tallies(me.id, [rival.id]))[0],
      questions: shown.map((q, i) => ({ text: q.text, options: q.options, ...(i < own.length ? {
        choice: own[i], correctIndex: q.correctIndex,
        ...(q.explanation ? { explanation: q.explanation } : {}), ...(q.reference ? { reference: q.reference } : {}),
        ...(duel.finishedAt ? { rivalChoice: other[i] } : {}),
      } : {}) })) };
  }

  /** The duel as this player may see it: the rival's side opens when the challenger has played. */
  async function load(me: SocialAccount, id: string) {
    const [duel] = await db.select().from(duels).where(eq(duels.id, id));
    if (!duel || (duel.from !== me.id && !(duel.to === me.id && duel.expiresAt))) throw new SocialError('Дуель не знайдено.');
    return { duel, rival: await friend(me, duel.from === me.id ? duel.to : duel.from) };
  }

  async function list(me: SocialAccount): Promise<DuelList> {
    const rows = await db.select().from(duels)
      .where(or(eq(duels.from, me.id), and(eq(duels.to, me.id), isNotNull(duels.expiresAt))))
      .orderBy(desc(duels.createdAt)).limit(SHOWN);
    const ids = [...new Set(rows.map(r => r.from === me.id ? r.to : r.from))];
    const known = new Map<string, SocialAccount>();
    for (const player of ids.length ? await db.select().from(people).where(inArray(people.id, ids)) : []) {
      if ((await friends.edge(me.id, player.id))?.status === 'friends') known.set(player.id, player);
    }
    return { tallies: await tallies(me.id, [...known.keys()]), duels: rows.flatMap(duel => {
      const rival = known.get(duel.from === me.id ? duel.to : duel.from);
      return rival ? [summary(me.id, duel, rival.settings.alias)] : [];
    }) };
  }

  async function start(me: SocialAccount, rivalId: string, themeId: string | null) {
    const rival = await friend(me, rivalId);
    const alive = and(isNull(duels.finishedAt), or(isNull(duels.expiresAt), gt(duels.expiresAt, new Date(now()).toISOString())));
    const open = () => db.select().from(duels).where(and(alive, eq(duels.from, me.id)));
    const existing = (await open()).find(duel => duel.to === rival.id);
    if (existing) {
      if (!existing.expiresAt) return view(me, existing, rival);
      throw new SocialError('Ви вже викликали цього друга. Дочекайтеся відповіді.');
    }
    const questions = (await pick(themeId, DUEL_QUESTIONS)).map(store);
    if (questions.length < DUEL_QUESTIONS) throw new SocialError('У цій темі замало питань. Оберіть іншу або випадкові.');
    const duel = await db.transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('duel'), hashtext(${me.id}))`);
      const active = await tx.select().from(duels).where(and(alive, eq(duels.from, me.id)));
      const same = active.find(d => d.to === rival.id);
      if (same) return same;
      if (active.length >= MAX_OPEN_DUELS) throw new SocialError('Забагато відкритих дуелей. Дочекайтеся відповідей.');
      const [created] = await tx.insert(duels).values({ id: randomUUID(), from: me.id, to: rival.id, themeId, questions,
        createdAt: new Date(now()).toISOString() }).returning();
      return created;
    });
    return view(me, duel, rival);
  }

  async function answer(me: SocialAccount, id: string, index: number, choice: number) {
    const { rival } = await load(me, id);
    const { duel, event } = await db.transaction(async tx => {
      const [current] = await tx.select().from(duels).where(eq(duels.id, id)).for('update');
      if (!current) throw new SocialError('Дуель не знайдено.');
      const mine = current.from === me.id;
      const own = mine ? current.fromAnswers : current.toAnswers;
      // A repeated request keeps the first answer.
      if (index < own.length) return { duel: current };
      if (index > own.length || choice >= current.questions[index].options.length) throw new SocialError('Оновіть дуель і спробуйте ще раз.');
      if (current.expiresAt && Date.parse(current.expiresAt) <= now()) throw new SocialError('Час на відповідь минув.');
      const answers = [...own, choice];
      const last = answers.length === DUEL_QUESTIONS;
      const patch: Partial<Duel> = mine ? { fromAnswers: answers } : { toAnswers: answers };
      if (last && mine) patch.expiresAt = new Date(now() + DUEL_HOURS * 3_600_000).toISOString();
      if (last && !mine) {
        patch.finishedAt = new Date(now()).toISOString();
        patch.fromScore = scoreOf(current.questions, current.fromAnswers);
        patch.toScore = scoreOf(current.questions, answers);
      }
      const [next] = await tx.update(duels).set(patch).where(eq(duels.id, id)).returning();
      return { duel: next, event: !last ? undefined : mine ? 'duel' as const : 'duel_done' as const };
    });
    if (event === 'duel_done') {
      await competition?.gameFinished({ id: 'duel-' + id, questions: DUEL_QUESTIONS, custom: false, players: [
        { owner: rival.owner, score: duel.fromScore! }, { owner: me.owner, score: duel.toScore! },
      ] }).catch(() => undefined);
    }
    if (event) { notify(rival.owner, event); notify(me.owner); }
    return view(me, duel, rival);
  }

  async function perform(owner: string, action: DuelAction): Promise<DuelList | DuelView> {
    const me = await friends.account(owner);
    if (action.type === 'start') return start(me, action.rivalId, action.themeId);
    if (action.type === 'answer') return answer(me, action.id, action.index, action.choice);
    if (action.type === 'list') return list(me);
    const { duel, rival } = await load(me, action.id);
    if (action.type === 'open') return view(me, duel, rival);
    const removed = await db.delete(duels)
      .where(and(eq(duels.id, duel.id), isNull(duels.finishedAt), sql`jsonb_array_length(${duels.toAnswers}) = 0`)).returning();
    if (!removed.length) throw new SocialError('Дуель уже почалася.');
    notify(rival.owner);
    return list(me);
  }
  return { perform };
}
