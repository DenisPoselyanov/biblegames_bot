import { afterEach, expect, it, vi } from 'vitest';
import { previewToday, rememberToday } from './todayCache';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('only previews a recent dashboard for the same Telegram user', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-27T10:00:00Z'));
  let value = '';
  vi.stubGlobal('localStorage', {
    getItem: () => value,
    setItem: (_: string, data: string) => { value = data; },
  });
  rememberToday('123', {
    date: '2026-12-27', timezone: 'UTC', generatedAt: new Date().toISOString(),
    dailyGoal: { completed: 0, target: 1, unit: 'lesson' },
    streak: { days: 2, lastActiveAt: null },
  });
  expect(previewToday('123')?.streak.days).toBe(2);
  const old = JSON.parse(value);
  old.view.activeLesson = {
    sessionId: 'session', checkpointBlockId: null,
    startedAt: '2026-12-27 09:00:00.123456+00', lastActivityAt: '2026-12-27 11:00:00+02',
    lesson: { id: 'lesson', planId: 'plan', moduleId: 'module', objectiveId: 'objective',
      title: 'Lesson', description: null, status: 'published', position: 0 },
  };
  value = JSON.stringify(old);
  expect(previewToday('123')?.activeLesson?.startedAt).toBe('2026-12-27T09:00:00.123Z');
  expect(previewToday('123')?.activeLesson?.lastActivityAt).toBe('2026-12-27T09:00:00.000Z');
  expect(previewToday('456')).toBeUndefined();
  expect(previewToday('guest')).toBeUndefined();
  vi.advanceTimersByTime(900_000);
  expect(previewToday('123')).toBeUndefined();
  value = 'invalid';
  expect(previewToday('123')).toBeUndefined();
});
