import WebAppImport from '@twa-dev/sdk';
import { resolveWebApp } from './telegramInterop';
export { parseKahootCodeFromStartParam } from './startParam';

// See telegramInterop.ts: the default import is not WebApp in the production bundle.
const WebApp: typeof WebAppImport = resolveWebApp<typeof WebAppImport>(
  WebAppImport,
  typeof window !== 'undefined'
    ? (window as unknown as { Telegram?: { WebApp?: unknown } }).Telegram?.WebApp
    : undefined,
);

export function initTelegramWebApp(): void {
  if (typeof WebApp.ready === 'function') {
    WebApp.ready();
  }
  if (typeof WebApp.expand === 'function') {
    WebApp.expand();
  }
  if (typeof WebApp.setHeaderColor === 'function') {
    WebApp.setHeaderColor('#101820');
  }
  if (typeof WebApp.setBackgroundColor === 'function') {
    WebApp.setBackgroundColor('#101820');
  }

  syncTelegramTheme();
}

export function isInsideTelegram(): boolean {
  return Boolean(WebApp.initDataUnsafe?.user?.id);
}

/** Відкрити зовнішнє посилання (браузер / Telegram in-app browser). */
export function openExternalLink(url: string): void {
  const target = url.trim();
  if (!target) return;

  if (isInsideTelegram()) {
    try {
      WebApp.openLink(target, { try_instant_view: false });
      return;
    } catch (e) {
      console.warn('openLink failed:', e);
    }
  }

  const opened = window.open(target, '_blank', 'noopener,noreferrer');
  if (!opened) {
    window.location.assign(target);
  }
}

export function getTelegramInitData(): string {
  return WebApp.initData ?? '';
}

export function getTelegramStartParam(): string {
  try {
    return WebApp.initDataUnsafe?.start_param ?? '';
  } catch {
    return '';
  }
}

const BOT_USERNAME = import.meta.env.VITE_BOT_USERNAME || 'biblegames_bot';

export function buildKahootStartLink(code: string): string {
  const param = `kahoot_${code.toUpperCase()}`;
  return `https://t.me/${BOT_USERNAME}?startapp=${param}`;
}

export const buildFriendLink = (code: string) => `https://t.me/${BOT_USERNAME}?startapp=f_${code}`;

export const buildDuelLink = (id: string) => `https://t.me/${BOT_USERNAME}?startapp=duel_${id}`;

/** Opens the share sheet with `text` and a link (the bot by default); the player picks who gets it. */
export function shareText(text: string, link = `https://t.me/${BOT_USERNAME}`): void {
  const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
  if (isInsideTelegram()) WebApp.openTelegramLink?.(url);
  else if (navigator.share) void navigator.share({ text: `${text}\n${link}` }).catch(() => undefined);
  else window.open(url, '_blank', 'noopener');
}

export function shareKahootRoom(code: string, title?: string): void {
  const link = buildKahootStartLink(code);
  const text = title
    ? `${title}\nКод: ${code}\nПриєднуйся до Kahoot!`
    : `Код кімнати: ${code}\nПриєднуйся до біблійної гри Kahoot!`;
  try {
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
    WebApp.openTelegramLink?.(shareUrl);
  } catch {
    void navigator.clipboard?.writeText(`${text}\n${link}`);
  }
}

export function copyKahootCode(code: string): void {
  try {
    void navigator.clipboard?.writeText(code);
  } catch {
    /* ignore */
  }
}

/** Sync Telegram header/background with active cosmetic theme */
export function syncTelegramChromeColors(backgroundColor: string): void {
  try {
    const color = backgroundColor as `#${string}`;
    if (typeof WebApp.setHeaderColor === 'function') {
      WebApp.setHeaderColor(color);
    }
    if (typeof WebApp.setBackgroundColor === 'function') {
      WebApp.setBackgroundColor(color);
    }
  } catch (e) {
    console.warn('Telegram chrome color sync failed:', e);
  }
}

/**
 * While something is dragged by finger, Telegram must not read a downward swipe
 * as «close the app» (Bot API 7.7+). Returns the undo.
 */
export function holdVerticalSwipes(): () => void {
  try {
    if (!WebApp.isVersionAtLeast?.('7.7') || !WebApp.isVerticalSwipesEnabled) return () => {};
    WebApp.disableVerticalSwipes();
    return () => WebApp.enableVerticalSwipes();
  } catch (e) {
    console.warn('Vertical swipes toggle failed:', e);
    return () => {};
  }
}

/** Apply Telegram theme colors to CSS custom properties */
export function syncTelegramTheme(): void {
  try {
    const tp = WebApp.themeParams;
    if (!tp) return;
    const root = document.documentElement;
    if (tp.bg_color) root.style.setProperty('--tg-bg', tp.bg_color);
    if (tp.text_color) root.style.setProperty('--tg-text', tp.text_color);
    if (tp.hint_color) root.style.setProperty('--tg-hint', tp.hint_color);
    if (tp.link_color) root.style.setProperty('--tg-link', tp.link_color);
    if (tp.button_color) root.style.setProperty('--tg-button', tp.button_color);
    if (tp.button_text_color) root.style.setProperty('--tg-button-text', tp.button_text_color);
    if (tp.secondary_bg_color) root.style.setProperty('--tg-secondary-bg', tp.secondary_bg_color);
  } catch (e) {
    console.warn('Telegram theme sync failed:', e);
  }
}

/** Show Telegram's native BackButton and wire it to a callback (Bot API 6.1+). No-op outside Telegram or on older clients. */
export function showBackButton(onClick: () => void): void {
  try {
    if (!WebApp.BackButton) return;
    if (typeof WebApp.isVersionAtLeast === 'function' && !WebApp.isVersionAtLeast('6.1')) return;
    WebApp.BackButton.onClick(onClick);
    WebApp.BackButton.show();
  } catch (e) {
    console.warn('BackButton show failed:', e);
  }
}

/** Hide Telegram's native BackButton and detach the given callback. */
export function hideBackButton(onClick: () => void): void {
  try {
    if (!WebApp.BackButton) return;
    WebApp.BackButton.offClick(onClick);
    WebApp.BackButton.hide();
  } catch (e) {
    console.warn('BackButton hide failed:', e);
  }
}

/**
 * Stack of back handlers so an open sheet/dialog can claim the native BackButton
 * (and the browser/Telegram "back" gesture it represents) without fighting the
 * route-level handler underneath it (`useTelegramBackButton`). Only the top of the
 * stack is ever registered with the native API — pushing hides+unregisters
 * whatever was on top, popping restores it. See MOTION_SYSTEM.md §20.3.
 */
const backHandlerStack: Array<() => void> = [];

function syncNativeBackButton(previousTop: (() => void) | undefined): void {
  const nextTop = backHandlerStack[backHandlerStack.length - 1];
  if (nextTop === previousTop) return;
  if (previousTop) hideBackButton(previousTop);
  if (nextTop) showBackButton(nextTop);
}

/** Push a back handler to the top of the stack; returns a function that pops it. Safe to call for nested overlays. */
export function pushBackHandler(onBack: () => void): () => void {
  const previousTop = backHandlerStack[backHandlerStack.length - 1];
  backHandlerStack.push(onBack);
  syncNativeBackButton(previousTop);

  return () => {
    const beforeRemovalTop = backHandlerStack[backHandlerStack.length - 1];
    const index = backHandlerStack.lastIndexOf(onBack);
    if (index !== -1) backHandlerStack.splice(index, 1);
    syncNativeBackButton(beforeRemovalTop);
  };
}

/** Show/hide Telegram MainButton with text and callback */
export function showMainButton(text: string, onClick: () => void): void {
  try {
    if (!WebApp.MainButton) return;
    WebApp.MainButton.setText(text);
    WebApp.MainButton.onClick(onClick);
    WebApp.MainButton.show();
  } catch (e) {
    console.warn('MainButton failed:', e);
  }
}

export function hideMainButton(): void {
  try {
    if (!WebApp.MainButton) return;
    WebApp.MainButton.offClick(() => {});
    WebApp.MainButton.hide();
  } catch (e) {
    console.warn('MainButton hide failed:', e);
  }
}

export const haptic = {
  impact: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'light') => {
    try {
      if (WebApp.HapticFeedback) {
        WebApp.HapticFeedback.impactOccurred(style);
      }
    } catch (e) {
      console.warn('Haptic impact failed:', e);
    }
  },
  notification: (type: 'error' | 'success' | 'warning') => {
    try {
      if (WebApp.HapticFeedback) {
        WebApp.HapticFeedback.notificationOccurred(type);
      }
    } catch (e) {
      console.warn('Haptic notification failed:', e);
    }
  },
  selection: () => {
    try {
      if (WebApp.HapticFeedback) {
        WebApp.HapticFeedback.selectionChanged();
      }
    } catch (e) {
      console.warn('Haptic selection failed:', e);
    }
  },
};

export { WebApp };
