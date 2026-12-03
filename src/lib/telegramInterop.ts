/**
 * `@twa-dev/sdk` ships CommonJS (`exports.default = WebApp`, flagged `__esModule`).
 * The production bundler's interop wraps it in node mode, so the default import is
 * the whole `exports` object, not WebApp: `initData` came back `undefined`, every
 * API call went out without `x-telegram-init-data` (401 missing_credentials), and
 * `ready()`/`expand()` never ran. Dev pre-bundling unwraps it, which is why this
 * only broke in the deployed bundle. Prefer the global the SDK itself installs
 * (`window.Telegram.WebApp`), otherwise unwrap a nested `default`.
 */
export function resolveWebApp<T>(mod: unknown, globalWebApp: unknown): T {
  if (globalWebApp && typeof globalWebApp === 'object') return globalWebApp as T;
  const m = mod as { default?: unknown } | null | undefined;
  if (m && typeof m === 'object' && !('initData' in m) && m.default && typeof m.default === 'object') {
    return m.default as T;
  }
  return mod as T;
}
