import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getTelegramStartParam } from '../lib/telegram';
import { startRoute } from '../lib/startParam';

let handled = false;

/** Opens the screen named by the launch link, once per app launch. */
export function StartParamRedirect() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    if (handled) return;
    handled = true;
    // Telegram keeps start_param across reloads: only redirect from the entry screen.
    const route = pathname === '/' ? startRoute(getTelegramStartParam()) : null;
    if (route) navigate(route, { replace: true });
  }, [navigate, pathname]);
  return null;
}
