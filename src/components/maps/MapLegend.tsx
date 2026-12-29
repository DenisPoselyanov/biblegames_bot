import { cx } from '../ui/cx';
import type { MapTone, SceneRoute } from './MapView';
import styles from './MapLegend.module.css';

export function MapLegend({ routes, tone }: { routes: SceneRoute[]; tone: MapTone }) {
  if (routes.length === 0) return null;
  return (
    <ul className={styles.legend} data-map-tone={tone}>
      {routes.map((route) => (
        <li key={route.id}>
          <span
            className={cx(styles.line, route.tone === 'alt' && styles.alt, route.legs.some((l) => l.probable) && styles.dashed)}
            aria-hidden
          />
          {route.label}
        </li>
      ))}
    </ul>
  );
}
