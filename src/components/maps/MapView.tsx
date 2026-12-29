/**
 * A map drawn from a prebuilt sheet (docs/BIBLE_MAPS.md §4): relief picture,
 * vector shores and rivers, soft realm blobs, routes, and HTML labels that keep
 * one size on every screen. The camera moves the drawn layer with a CSS
 * transform and redraws it once it has stopped.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { frameFor, project, sheetHeight, type Frame, type LonLat, type Point, type Sheet } from '../../lib/maps/projection';
import { samplePath, smoothPath } from '../../lib/maps/route';
import { SHEETS, type SheetId } from '../../lib/maps/sheets';
import { cx } from '../ui/cx';
import { layoutLabels, type Side, type TextKind } from './labelLayout';
import { focusFrame, frameTransform } from './mapCamera';
import styles from './MapView.module.css';

export type MapTone = 'light' | 'dark';

export interface ScenePlace {
  id: string;
  name: string;
  at: LonLat;
  /** Preferred side of the label. */
  side?: Side;
  main?: boolean;
  /** Identification is argued about: «?» and a note below the map. */
  disputed?: boolean;
  /** Left out, dot and all, until there is room for its name and a tap of its own. */
  extra?: boolean;
}

export interface SceneRoute {
  id: string;
  /** `alt` — the second way on the same map, told apart by colour. */
  tone: 'main' | 'alt';
  label: string;
  legs: Array<{ mode: 'land' | 'sea'; probable: boolean; points: LonLat[] }>;
}

export interface MapScene {
  sheet: SheetId;
  /** west, south, east, north */
  box: readonly [number, number, number, number];
  aspect: number;
  openAt?: LonLat;
  realms: string[];
  places: ScenePlace[];
  texts: Array<{ kind: TextKind; name: string; at: LonLat }>;
  routes: SceneRoute[];
  /** What a screen reader hears instead of the picture. */
  summary: string;
}

interface VectorSheet {
  land: string;
  lakes: string;
  rivers: string;
  approximateCoast: string;
}

const vectors = import.meta.glob<VectorSheet>('../../assets/maps/vector-*.json', { import: 'default' });
const pictures = import.meta.glob<string>('../../assets/maps/*.webp', { eager: true, query: '?url', import: 'default' });
const realmBoxes = import.meta.glob<Record<string, Frame>>('../../assets/maps/realms.json', {
  eager: true,
  import: 'default',
});

const picture = (name: string) => pictures[`../../assets/maps/${name}.webp`];
const realms = Object.values(realmBoxes)[0] ?? {};

/** The frame the drawn layer is made for: the target, once the camera has arrived. */
function useSettledFrame(target: Frame, calm: boolean, free: boolean) {
  const [settled, setSettled] = useState(target);
  const { x, y, width, height } = target;
  useEffect(() => {
    if (calm && !free) return undefined;
    // Under a finger: once it rests. Otherwise longer than --duration-emphasis, the camera's transition.
    const timer = window.setTimeout(() => setSettled({ x, y, width, height }), free ? 150 : 600);
    return () => window.clearTimeout(timer);
  }, [x, y, width, height, calm, free]);
  return calm && !free ? target : settled;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => entry.contentRect.width > 0 && setWidth(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function MapView({
  scene,
  tone,
  focus,
  drawing,
  calm = false,
  fallback,
  frame,
  onPlace,
}: {
  scene: MapScene;
  tone: MapTone;
  /** The camera comes closer to this point. */
  focus?: LonLat;
  /** Routes to draw as a line that grows. */
  drawing?: string[];
  /** Minimal motion: routes are drawn at once and the camera stays put. */
  calm?: boolean;
  /** Shown instead of the map when its files do not load. */
  fallback?: ReactNode;
  /** The camera is in the reader's hands: draw exactly this frame, edge to edge. */
  frame?: Frame;
  /** Places become buttons. */
  onPlace?: (id: string) => void;
}) {
  const sheet: Sheet = SHEETS[scene.sheet];
  const base = frameFor(sheet, scene.box, scene.aspect);
  const target = frame ?? (focus && !calm ? focusFrame(base, project(sheet, focus)) : base);
  const settled = useSettledFrame(target, calm, frame !== undefined);
  const [ref, width] = useWidth();
  const id = useId();
  const [vector, setVector] = useState<VectorSheet | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = vectors[`../../assets/maps/vector-${scene.sheet}.json`];
    (load ? load() : Promise.reject(new Error('sheet not built'))).then(
      (loaded) => alive && setVector(loaded),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [scene.sheet]);

  if (failed && fallback) return <>{fallback}</>;

  const height = width / scene.aspect;
  const toScreen = (lonlat: LonLat) => {
    const [x, y] = project(sheet, lonlat);
    return { x: ((x - target.x) / target.width) * width, y: ((y - target.y) / target.height) * height };
  };
  const places = scene.places.map((place) => ({
    ...place,
    ...toScreen(place.at),
    text: place.disputed ? `${place.name} ?` : place.name,
  }));
  const texts = scene.texts.map((text) => ({ ...text, ...toScreen(text.at), text: text.name }));
  const lines = scene.routes.flatMap((route) =>
    route.legs.map((leg) =>
      samplePath(leg.points.map((point) => project(sheet, point))).map(([x, y]): Point => [
        ((x - target.x) / target.width) * width,
        ((y - target.y) / target.height) * height,
      ]),
    ),
  );
  const layout = layoutLabels(width, height, places, texts, lines);
  const moving = settled.x !== target.x || settled.y !== target.y || settled.width !== target.width;
  const percent = ({ x, y }: { x: number; y: number }) => ({ left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%` });
  const whole = { x: 0, y: 0, width: sheet.width, height: sheetHeight(sheet) };

  return (
    <div
      ref={ref}
      className={cx(styles.map, scene.aspect < 1 && styles.portrait, calm && styles.calm, frame && styles.free)}
      data-map-tone={tone}
      style={frame ? undefined : { aspectRatio: scene.aspect }}
        // A picture hides what is inside it from screen readers, buttons included.
      role={onPlace ? 'group' : 'img'}
      aria-label={scene.summary}
    >
      {failed && <p className={styles.failed}>Карта не завантажилась.</p>}
      {vector && (
        <svg
          className={cx(styles.canvas, moving && !frame && styles.moving)}
          style={moving ? { transform: frameTransform(settled, target) } : undefined}
          viewBox={`${settled.x} ${settled.y} ${settled.width} ${settled.height}`}
          aria-hidden
        >
          <defs>
            <clipPath id={`${id}land`}>
              <path d={vector.land} />
            </clipPath>
            {scene.realms.map((realm) => (
              <mask key={realm} id={`${id}${realm}`} maskUnits="userSpaceOnUse" {...realms[realm]}>
                <image href={picture(`realm-${realm}`)} {...realms[realm]} preserveAspectRatio="none" />
              </mask>
            ))}
            <clipPath id={`${id}sheet`}>
              <rect {...whole} />
            </clipPath>
          </defs>
          {/* A free camera can see past the sheet: nothing is drawn there. */}
          <g clipPath={frame ? `url(#${id}sheet)` : undefined}>
            <rect className={styles.sea} {...whole} />
            {/* The land drawn above hides the inner half, so these read as depth along the shore. */}
            <path className={styles.shallowsWide} d={vector.land} />
            <path className={styles.shallows} d={vector.land} />
            <path className={styles.landFill} d={vector.land} />
            <image
              href={picture(`relief-${sheet.id}-${tone}`)}
              width={whole.width}
              height={whole.height}
              clipPath={`url(#${id}land)`}
            />
            {scene.realms.map((realm, index) => (
              <rect
                key={realm}
                className={cx(styles.blob, styles[`blob${index % 3}`])}
                mask={`url(#${id}${realm})`}
                {...realms[realm]}
              />
            ))}
            <path className={styles.rivers} d={vector.rivers} />
            <path className={styles.lakes} d={vector.lakes} />
            <path className={styles.approximate} d={vector.approximateCoast} />
            {scene.routes.map((route) => {
              const legs = route.legs.map((leg) => ({ ...leg, d: smoothPath(leg.points.map((p) => project(sheet, p))) }));
              const draws = !calm && drawing?.includes(route.id);
              return (
                <g key={route.id} mask={draws ? `url(#${id}draw-${route.id})` : undefined}>
                  {draws && (
                    <mask id={`${id}draw-${route.id}`} maskUnits="userSpaceOnUse" {...whole}>
                      <path
                        className={styles.reveal}
                        d={legs.map((leg, i) => (i === 0 ? leg.d : leg.d.replace(/^M[^C]*/, ''))).join('')}
                        pathLength={1}
                        strokeWidth={base.width * 0.05}
                      />
                    </mask>
                  )}
                  {legs.map((leg) => (
                    <path key={`halo ${leg.d}`} className={styles.routeHalo} d={leg.d} />
                  ))}
                  {legs.map((leg) => (
                    <path
                      key={leg.d}
                      className={cx(
                        styles.route,
                        route.tone === 'alt' && styles.routeAlt,
                        leg.mode === 'sea' && styles.seaLeg,
                        leg.probable && styles.probable,
                      )}
                      d={leg.d}
                    />
                  ))}
                </g>
              );
            })}
          </g>
        </svg>
      )}
      {vector && (
        <div className={styles.overlay} aria-hidden={onPlace ? undefined : true}>
          {texts.map((text, i) => {
            const spot = layout.texts[i];
            return (
              spot && (
                <span key={text.name} className={cx(styles.text, styles[text.kind])} style={percent(spot)} aria-hidden>
                  {text.name}
                </span>
              )
            );
          })}
          {places.map((place, i) => {
            // Off the screen in a free camera: nothing to show, and nothing to tab to.
            if (place.x < 0 || place.y < 0 || place.x > width || place.y > height) return null;
            if (!layout.shown[i]) return null;
            const side = layout.places[i];
            const className = cx(styles.place, place.main && styles.main, place.disputed && styles.disputed);
            const inside = (
              <>
                <span className={styles.dot} />
                {side && <span className={cx(styles.label, styles[side])}>{place.text}</span>}
              </>
            );
            return onPlace ? (
              <button
                key={place.id}
                type="button"
                className={cx(className, styles.button)}
                style={percent(place)}
                aria-label={`${place.name}: про це місце`}
                onClick={() => onPlace(place.id)}
              >
                <span className={styles.anchor}>{inside}</span>
              </button>
            ) : (
              <span key={place.id} className={className} style={percent(place)}>
                {inside}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
