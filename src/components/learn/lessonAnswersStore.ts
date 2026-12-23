/**
 * Phase 4.5 WS5 / F1 — the reader's answers inside a lesson survive leaving
 * and resuming it. Owner decision 2026-12-04: answers live only on the
 * player's device (localStorage, keyed by lesson session), no server contract
 * change; they are cleared once the lesson is completed.
 *
 * Interactive blocks keep their state through `useBlockState`. Without a
 * `LessonAnswersProvider` above them (legacy one-block view, dev fixtures) it
 * behaves exactly like `useState`.
 */
export interface BlockAnswer {
  /** The block's own UI state, JSON-serializable. */
  state: unknown;
  /** The reader has given an answer (F2: «Далі» unlocks). */
  done: boolean;
  /** Right/wrong for graded blocks; `null` for blocks without a right answer. */
  correct: boolean | null;
}

export type LessonAnswers = Record<string, BlockAnswer>;

interface StoredAnswers {
  savedAt: number;
  answers: LessonAnswers;
}

const KEY_PREFIX = 'bible-game-lesson-answers:';
/** Abandoned lessons' answers are dropped after this long. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadLessonAnswers(sessionId: string, now = Date.now()): LessonAnswers {
  const store = storage();
  if (!store) return {};
  try {
    // Housekeeping: forget other sessions' answers that were never finished.
    for (let i = store.length - 1; i >= 0; i--) {
      const key = store.key(i);
      if (!key?.startsWith(KEY_PREFIX) || key === KEY_PREFIX + sessionId) continue;
      const saved = JSON.parse(store.getItem(key) ?? 'null') as StoredAnswers | null;
      if (!saved || typeof saved.savedAt !== 'number' || now - saved.savedAt > MAX_AGE_MS) store.removeItem(key);
    }
    const saved = JSON.parse(store.getItem(KEY_PREFIX + sessionId) ?? 'null') as StoredAnswers | null;
    return saved && typeof saved.answers === 'object' && saved.answers !== null ? saved.answers : {};
  } catch {
    return {};
  }
}

export function saveLessonAnswers(sessionId: string, answers: LessonAnswers, now = Date.now()): void {
  try {
    storage()?.setItem(KEY_PREFIX + sessionId, JSON.stringify({ savedAt: now, answers } satisfies StoredAnswers));
  } catch {
    // Full or blocked storage: answers still work for this visit, they just won't survive a reload.
  }
}

export function clearLessonAnswers(sessionId: string): void {
  try {
    storage()?.removeItem(KEY_PREFIX + sessionId);
  } catch {
    // ignore — see saveLessonAnswers
  }
}
