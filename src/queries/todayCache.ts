import { todayView, type TodayView } from '../../contracts/api/learning';

const key = 'learning:today-preview:v1';
const ttl = 15 * 60_000;

// A single display-only snapshot. No initData, reward summary or credentials.
export function rememberToday(userId: string, view: TodayView) {
  if (!/^\d+$/.test(userId)) return;
  try {
    localStorage.setItem(key, JSON.stringify({
      userId, saved: Date.now(), view: { ...view, recentOutcome: undefined },
    }));
  } catch { /* Storage can be disabled in WebView. */ }
}

export function previewToday(userId: string): TodayView | undefined {
  if (!/^\d+$/.test(userId)) return;
  try {
    const cached = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (cached?.userId !== userId || !Number.isFinite(cached.saved)) return;
    const age = Date.now() - cached.saved;
    if (age < 0 || age >= ttl || cached.view?.date !== new Date().toISOString().slice(0, 10)) return;
    // Older responses contain PostgreSQL timestamps such as
    // 2026-12-27 10:00:00.123456+00. Migrate only these fields before validation.
    const { activeLesson, streak } = cached.view;
    if (activeLesson) {
      activeLesson.startedAt = postgresDate(activeLesson.startedAt);
      activeLesson.lastActivityAt = postgresDate(activeLesson.lastActivityAt);
    }
    if (streak) streak.lastActiveAt = postgresDate(streak.lastActiveAt);
    const parsed = todayView.safeParse(cached.view);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

function postgresDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?[+-]\d{2}(?::\d{2})?$/.test(value)) return value;
  const iso = value.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00');
  return Number.isFinite(Date.parse(iso)) ? new Date(iso).toISOString() : value;
}
