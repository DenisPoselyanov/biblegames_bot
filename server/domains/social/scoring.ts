import { nominations, type Nomination, type Scores } from '../../../contracts/schemas/competition';

export type EventCategory = 'lessons' | 'practice' | 'games';
export interface ScoreEvent { category: EventCategory; points: number; at: string }

const DAY_POINTS = 20;
const GAMES_PER_DAY = 3;
const WEEK_MS = 7 * 86_400_000;

/** Monday (UTC) of the week `at` falls into, as `YYYY-MM-DD`. */
export function weekOf(at: Date): string {
  const sinceMonday = (at.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate() - sinceMonday))
    .toISOString().slice(0, 10);
}

export function weekEnd(week: string): number {
  return Date.parse(week + 'T00:00:00Z') + WEEK_MS;
}

/** All caps live here: the journal keeps every verified action. */
export function weekScores(events: ScoreEvent[]): Scores {
  const sum = { lessons: 0, practice: 0, games: 0 };
  const days = new Set<string>();
  const gamesPerDay = new Map<string, number>();
  for (const event of [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const day = new Date(event.at).toISOString().slice(0, 10);
    days.add(day);
    if (event.category === 'games') {
      const played = gamesPerDay.get(day) ?? 0;
      if (played >= GAMES_PER_DAY) continue;
      gamesPerDay.set(day, played + 1);
    }
    sum[event.category] += event.points;
  }
  const capped = {
    lessons: Math.min(sum.lessons, nominations.lessons.max),
    practice: Math.min(sum.practice, nominations.practice.max),
    games: Math.min(sum.games, nominations.games.max),
    days: Math.min(days.size * DAY_POINTS, nominations.days.max),
  };
  return { ...capped, total: capped.lessons + capped.practice + capped.games + capped.days };
}

/** 1-2-2-4 ranking. A cup needs three people who scored in that nomination. */
export function placeIn(category: Nomination, me: Scores, circle: Scores[]): number | null {
  const scored = [me, ...circle].filter(s => s[category] > 0);
  if (me[category] <= 0 || scored.length < 3) return null;
  const place = 1 + scored.filter(s => s[category] > me[category]).length;
  return place <= 3 ? place : null;
}

export const GAME_MIN_QUESTIONS = 10;
const PARTICIPATION = 10;
const PLACE_BONUS = [30, 20, 10];

export interface GameResult {
  id: string;
  questions: number;
  /** The host hand-picked the questions. */
  custom: boolean;
  players: Array<{ owner: string; score: number }>;
}

export function gamePoints(game: GameResult): Array<{ owner: string; points: number }> {
  if (game.custom || game.questions < GAME_MIN_QUESTIONS) return [];
  const best = new Map<string, number>();
  for (const { owner, score } of game.players) {
    if (score > 0) best.set(owner, Math.max(score, best.get(owner) ?? 0));
  }
  if (best.size < 2) return [];
  return [...best].map(([owner, score]) => {
    const place = [...best.values()].filter(other => other > score).length;
    return { owner, points: PARTICIPATION + (PLACE_BONUS[place] ?? 0) };
  });
}
