import { describe, expect, it } from 'vitest';
import { resolveWebApp } from './telegramInterop';

const webApp = { initData: 'query_id=1&hash=abc', ready: () => {} };

describe('resolveWebApp', () => {
  it('prefers the global window.Telegram.WebApp', () => {
    const other = { initData: '' };
    expect(resolveWebApp(other, webApp)).toBe(webApp);
  });

  it('unwraps a CJS exports object whose default is WebApp (prod bundle interop)', () => {
    const cjsExports = { __esModule: true, default: webApp };
    expect(resolveWebApp(cjsExports, undefined)).toBe(webApp);
  });

  it('returns the module as-is when it already is WebApp', () => {
    expect(resolveWebApp(webApp, undefined)).toBe(webApp);
  });
});
