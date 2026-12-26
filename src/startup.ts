import { installErrorReporter } from './lib/errorReporter';
import { isFeatureEnabled } from './lib/flags';
import { initTelegramWebApp, WebApp } from './lib/telegram';

installErrorReporter();

// The host can show the HTML loading state while React and the API load.
try {
  initTelegramWebApp();
} catch (error) {
  console.warn('Telegram initialization failed', error);
}

const home = location.pathname.replace(/\/$/, '') === import.meta.env.BASE_URL.replace(/\/$/, '');
if (home && isFeatureEnabled('learningShellV2') && isFeatureEnabled('today_dashboard')) {
  const userId = WebApp.initDataUnsafe?.user?.id?.toString() ?? 'guest';
  void import('./queries/today').then(({ prefetchToday }) => prefetchToday(userId));
}

void import('./main').catch((error) => {
  const root = document.getElementById('root');
  if (root) {
    const retry = document.createElement('button');
    retry.textContent = 'Не вдалося завантажити застосунок. Повторити';
    retry.onclick = () => location.reload();
    root.replaceChildren(retry);
  }
  throw error;
});
