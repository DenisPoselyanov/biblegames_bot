import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearLessonAnswers, loadLessonAnswers, saveLessonAnswers } from './lessonAnswersStore';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
  };
}

const DAY = 24 * 60 * 60 * 1000;
const answer = { state: 1, done: true, correct: true };

describe('lesson answers storage (F1)', () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = memoryStorage();
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it('round-trips answers per lesson session', () => {
    saveLessonAnswers('s1', { b1: answer });
    expect(loadLessonAnswers('s1')).toEqual({ b1: answer });
    expect(loadLessonAnswers('s2')).toEqual({});
  });

  it('clears a session after completion', () => {
    saveLessonAnswers('s1', { b1: answer });
    clearLessonAnswers('s1');
    expect(loadLessonAnswers('s1')).toEqual({});
  });

  it("drops other sessions' answers older than 30 days, keeps recent ones", () => {
    const now = 100 * DAY;
    saveLessonAnswers('old', { b1: answer }, now - 31 * DAY);
    saveLessonAnswers('recent', { b1: answer }, now - DAY);
    loadLessonAnswers('current', now);
    expect(localStorage.getItem('bible-game-lesson-answers:old')).toBeNull();
    expect(loadLessonAnswers('recent', now)).toEqual({ b1: answer });
  });

  it('survives corrupted or missing storage', () => {
    localStorage.setItem('bible-game-lesson-answers:s1', '{not json');
    expect(loadLessonAnswers('s1')).toEqual({});
    delete (globalThis as { localStorage?: Storage }).localStorage;
    expect(loadLessonAnswers('s1')).toEqual({});
    expect(() => saveLessonAnswers('s1', { b1: answer })).not.toThrow();
  });
});
