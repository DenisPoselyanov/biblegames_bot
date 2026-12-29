import { useSyncExternalStore } from 'react';
import type { MapTone } from './MapView';

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
  return () => observer.disconnect();
}

/** The map follows the applied theme, which sets `color-scheme` on the root. */
export function useMapTone(): MapTone {
  return useSyncExternalStore<MapTone>(
    subscribe,
    () => (document.documentElement.style.colorScheme === 'dark' ? 'dark' : 'light'),
    () => 'light',
  );
}
