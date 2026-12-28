import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dueItems, loadItems, remember, reschedule, streak } from './review';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

const DAY = 24 * 60 * 60 * 1000;
const block = (id: string) => ({ id, position: 0, blockType: 'spot_error', schemaVersion: 1, payload: {} });

describe('review schedule', () => {
  it('keeps answered graded tasks and brings mistakes back sooner', () => {
    remember([block('a'), block('b'), block('c')], {
      a: { state: 0, done: true, correct: true },
      b: { state: 1, done: true, correct: false },
    }, 0);
    expect(loadItems().map((i) => i.id)).toEqual(['a', 'b']);
    expect(dueItems(loadItems(), DAY).map((i) => i.id)).toEqual(['b']);
    expect(dueItems(loadItems(), 3 * DAY).map((i) => i.id)).toEqual(['b', 'a']);
    reschedule('a', true, 3 * DAY);
    expect(loadItems().find((i) => i.id === 'a')!.due).toBe(10 * DAY);
  });

  it('counts a streak that survives until the end of today', () => {
    const today = new Date(2026, 0, 10);
    expect(streak(['2026-01-08', '2026-01-09'], today)).toBe(2);
    expect(streak(['2026-01-09', '2026-01-10'], today)).toBe(2);
    expect(streak(['2026-01-07'], today)).toBe(0);
  });
});
