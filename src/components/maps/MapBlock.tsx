/**
 * The `map` lesson block (docs/BIBLE_MAPS.md §4.6): the map follows the telling
 * step by step. With the `lessonMaps` flag off, or when the sheet does not load,
 * the same content is shown as text.
 */
import { lazy, Suspense, useCallback, useState, type CSSProperties } from 'react';
import type { z } from 'zod';
import type { mapPayload } from '../../../contracts/schemas/lessonBlocks';
import { usePreferences } from '../../hooks/usePreferences';
import { isFeatureEnabled } from '../../lib/flags';
import { Kicker } from '../learn/InteractiveBlocks';
import { Icon } from '../Icon';
import { useOptionalMotionCapabilities } from '../motion/MotionProvider';
import { Button } from '../ui/Button';
import { buildScene, PERIODS, PLACES, placeName, placeText, ROUTES } from './gazetteer';
import { MapCredits } from './MapCredits';
import { MapLegend } from './MapLegend';
import { PlaceSheet } from './PlaceSheet';
import { useMapTone } from './useMapTone';
import styles from './MapBlock.module.css';

const MapView = lazy(() => import('./MapView').then((m) => ({ default: m.MapView })));
const MapFullscreen = lazy(() => import('./MapFullscreen').then((m) => ({ default: m.MapFullscreen })));

export function MapBlock({ payload }: { payload: z.infer<typeof mapPayload> }) {
  const { bibleTranslation } = usePreferences();
  const tone = useMapTone();
  const calm = useOptionalMotionCapabilities()?.effectiveIntensity === 'minimal';
  const [step, setStep] = useState(0);
  const [full, setFull] = useState(false);
  // One id shows its card; several, the choice between them.
  const [open, setOpen] = useState<string[] | null>(null);
  const openNear = useCallback((_id: string, near: string[]) => setOpen(near), []);
  const closeFull = useCallback(() => setFull(false), []);
  const closePlace = useCallback(() => setOpen(null), []);
  const steps = payload.steps;
  const current = steps?.[step];
  // What earlier steps showed stays on the map, faded; only the newest way is drawn.
  const routeIds = steps ? [...new Set(steps.slice(0, step + 1).flatMap((s) => s.routes))] : (payload.routes ?? []);
  const scene = buildScene(
    { view: payload.view, period: payload.period, places: payload.places, routes: routeIds, now: current?.routes, focus: current?.focus, highlight: current?.highlight },
    bibleTranslation,
  );

  const allRoutes = [...new Set(steps ? steps.flatMap((s) => s.routes) : (payload.routes ?? []))];
  const asText = (
    <div className={styles.text}>
      <ul>
        {payload.places.map((id) => (
          <li key={id}>
            <strong>{placeName(id, bibleTranslation)}.</strong> {placeText(PLACES[id]?.about ?? '', bibleTranslation)}
          </li>
        ))}
      </ul>
      {allRoutes.map((id) => {
        const route = ROUTES[id];
        if (!route) return null;
        const stops = route.legs.flatMap((leg) => leg.through).filter((p): p is string => typeof p === 'string');
        return (
          <p key={id}>
            {placeText(route.label, bibleTranslation)}: {[...new Set(stops)].map((p) => placeName(p, bibleTranslation)).join(' → ')}
          </p>
        );
      })}
    </div>
  );

  // With the whole screen there is room for the stops of the ways shown, too.
  const stops = routeIds.flatMap((id) => ROUTES[id]?.legs.flatMap((leg) => leg.through) ?? []);
  const fullScene = full
    ? buildScene(
        {
          view: payload.view,
          period: payload.period,
          places: payload.places,
          extras: [...new Set(stops.filter((p): p is string => typeof p === 'string'))],
          routes: routeIds,
          now: current?.routes,
          focus: current?.focus,
          highlight: current?.highlight,
        },
        bibleTranslation,
      )
    : null;

  const showMap = isFeatureEnabled('lessonMaps') && scene !== null;
  const focusAt = current?.focus ? PLACES[current.focus]?.at : undefined;
  const doubts = payload.places.filter((id) => PLACES[id]?.certainty === 'disputed');

  return (
    <div className={styles.block}>
      <Kicker icon="globe">Карта</Kicker>
      {/* Above what a step changes: never under the lesson's bottom bar, and still between steps. */}
      {steps && steps.length > 1 && (
        <div className={styles.controls}>
          <Button variant="tertiary" disabled={step === 0} onClick={() => setStep(step - 1)}>
            Назад
          </Button>
          <span className={styles.count}>
            {step + 1} з {steps.length}
          </span>
          <Button variant="secondary" disabled={step === steps.length - 1} onClick={() => setStep(step + 1)}>
            Далі
          </Button>
        </div>
      )}
      {current && (
        <p className={styles.step} aria-live="polite">
          {placeText(current.text, bibleTranslation)}
        </p>
      )}
      {showMap ? (
        <>
          <div className={styles.frame} style={{ '--map-aspect': scene.aspect } as CSSProperties}>
            <Suspense fallback={<div className={styles.loading} data-map-tone={tone} style={{ aspectRatio: scene.aspect }} />}>
              <MapView scene={scene} tone={tone} focus={focusAt} drawing={current?.routes} calm={calm} fallback={asText} onPlace={openNear} />
            </Suspense>
          </div>
          <MapLegend routes={scene.routes} tone={tone} />
          <Button variant="tertiary" onClick={() => setFull(true)}>
            <Icon name="maximize" size={18} /> На весь екран
          </Button>
          {fullScene && (
            <Suspense fallback={null}>
              <MapFullscreen scene={fullScene} tone={tone} onPlace={openNear} onClose={closeFull} covered={open !== null} calm={calm} />
            </Suspense>
          )}
          <PlaceSheet ids={open} translation={bibleTranslation} onPick={(id) => setOpen([id])} onClose={closePlace} />
        </>
      ) : (
        asText
      )}
      {payload.caption && <p className={styles.note}>{placeText(payload.caption, bibleTranslation)}</p>}
      {showMap && (
        <details className={styles.about}>
          <summary>Що тут точно, а що ні</summary>
          {doubts.map((id) => (
            <p key={id}>
              <strong>{placeName(id, bibleTranslation)} ?</strong> {placeText(PLACES[id].doubt ?? '', bibleTranslation)}
            </p>
          ))}
          <p>Пунктир — приблизний шлях: дорогу текст не називає.</p>
          {PERIODS[payload.period]?.note && <p>{placeText(PERIODS[payload.period].note!, bibleTranslation)}</p>}
        </details>
      )}
      {showMap && <MapCredits />}
    </div>
  );
}
