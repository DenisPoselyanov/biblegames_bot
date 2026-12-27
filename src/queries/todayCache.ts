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
    const parsed = todayView.safeParse(cached.view);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}
