/**
 * A map drawn from a prebuilt sheet (docs/BIBLE_MAPS.md §4): relief picture,
 * vector shores and rivers, soft realm blobs, routes, and HTML labels that keep
 * one size on every screen. The camera moves what is drawn with CSS transforms
 * only and redraws it once it has stopped. The routes are a picture of their
 * own, so a growing line does not repaint the land under it.
 */
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { frameFor, project, sheetHeight, type Frame, type LonLat, type Point, type Sheet } from '../../lib/maps/projection';
import { samplePath, smoothPath } from '../../lib/maps/route';
import { SHEETS, type SheetId } from '../../lib/maps/sheets';
import { cx } from '../ui/cx';
import { labelGap, layoutLabels, type Side, type TextKind } from './labelLayout';
import { carried, focusFrame, frameTransform, underFinger } from './mapCamera';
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
  /** No name: it would give a task's answer away. */
  quiet?: boolean;
  /** The answer of a task, shown on the point. */
  mark?: 'correct' | 'wrong';
  /** What the button is called, when not «name: about this place». */
  ariaLabel?: string;
}

export interface SceneRoute {
  id: string;
  /** `alt` — the second way on the same map, told apart by colour. */
  tone: 'main' | 'alt';
  /** A second mark besides colour: every other way of a map is a double line. */
  double?: boolean;
  /** Walked at an earlier step: still there, but faint. */
  past?: boolean;
  label: string;
  legs: Array<{ mode: 'land' | 'sea' | 'crossing'; probable: boolean; points: LonLat[] }>;
}

export interface MapScene {
  sheet: SheetId;
  /** west, south, east, north */
  box: readonly [number, number, number, number];
  aspect: number;
  openAt?: LonLat;
  realms: string[];
  places: ScenePlace[];
  texts: Array<{ kind: TextKind; name: string; at: LonLat; lit?: boolean }>;
  routes: SceneRoute[];
  /** Ids of rivers and realms that the step speaks of. */
  highlight?: string[];
  /** Rivers of the view that are not part of every map of the sheet. */
  rivers?: string[];
  /** What a screen reader hears instead of the picture. */
  summary: string;
}

interface VectorSheet {
  land: string;
  lakes: string;
  rivers: string;
  approximateCoast: string;
  named: Record<string, string>;
}

const vectors = import.meta.glob<VectorSheet>('../../assets/maps/vector-*.json', { import: 'default' });
const pictures = import.meta.glob<string>('../../assets/maps/*.webp', { eager: true, query: '?url', import: 'default' });
const realmBoxes = import.meta.glob<Record<string, Frame>>('../../assets/maps/realms.json', {
  eager: true,
  import: 'default',
});

const picture = (name: string) => pictures[`../../assets/maps/${name}.webp`];
const realms = Object.values(realmBoxes)[0] ?? {};

/** Moves a free camera between redraws, without React. */
export interface MapCamera {
  preview: (frame: Frame) => void;
}

const sameFrame = (a: Frame, b: Frame) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** A label or point, put at fractions of the map's sides by a transform. */
const carry = (u: number, v: number) => `translate(${u * 100}%, ${v * 100}%)`;

/** The frame the drawn layer is made for: the target, once the camera has arrived. */
function useSettledFrame(target: Frame, calm: boolean, free: boolean) {
  const [settled, setSettled] = useState(target);
  const { x, y, width, height } = target;
  useEffect(() => {
    if (calm || free) return undefined;
    // Longer than --duration-emphasis, the camera's transition.
    const timer = window.setTimeout(() => setSettled({ x, y, width, height }), 600);
    return () => window.clearTimeout(timer);
  }, [x, y, width, height, calm, free]);
  // A free camera is redrawn only when the reader's hand has stopped: at once.
  return calm || free ? target : settled;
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
  camera,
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
  /** Places become buttons. `near` is every place the tap could have meant, `id` among them. */
  onPlace?: (id: string, near: string[]) => void;
  camera?: Ref<MapCamera>;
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
    // The relief is decoded before anything is drawn, not under the first gesture.
    const relief = new Image();
    relief.src = picture(`relief-${scene.sheet}-${tone}`);
    const decoded = relief.decode?.().catch(() => undefined);
    (load ? Promise.all([load(), decoded]).then(([loaded]) => loaded) : Promise.reject(new Error('sheet not built'))).then(
      (loaded) => alive && setVector(loaded),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [scene.sheet, tone]);

  const root = useRef<HTMLDivElement | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const live = useRef<{ from: Frame; to: Frame } | null>(null);

  /** Puts the drawn layer and the labels where `to` has them, or back where they were drawn. */
  const show = (to: Frame | null) => {
    if (!frame || !layer.current || !root.current) return;
    layer.current.style.transform = to ? frameTransform(frame, to) : '';
    root.current.classList.toggle(styles.held, to !== null);
    for (const node of root.current.querySelectorAll<HTMLElement>('[data-u]')) {
      const at: Point = [Number(node.dataset.u), Number(node.dataset.v)];
      node.style.transform = carry(...(to ? carried(at, frame, to) : at));
    }
  };
  useImperativeHandle(camera, () => ({
    preview: (to) => {
      if (!frame) return;
      live.current = { from: frame, to };
      show(to);
    },
  }));
  // After a redraw everything stands at its own place again, unless the hand has
  // already taken this same frame further.
  useLayoutEffect(() => {
    if (!frame) return;
    if (live.current && !sameFrame(live.current.from, frame)) live.current = null;
    show(live.current?.to ?? null);
  });

  /** A press from the keyboard means its own button; a tap may land between close places. */
  const press = (id: string, event: MouseEvent) => {
    const spots = [...(root.current?.querySelectorAll<HTMLElement>('[data-place]') ?? [])].map((node): [string, Point] => {
      const { x, y } = node.getBoundingClientRect();
      return [node.dataset.place!, [x, y]];
    });
    const near = event.detail ? underFinger([event.clientX, event.clientY], spots) : [];
    onPlace?.(near[0] ?? id, near.length ? near : [id]);
  };

  if (failed && fallback) return <>{fallback}</>;

  const height = width / scene.aspect;
  const toScreen = (lonlat: LonLat) => {
    const [x, y] = project(sheet, lonlat);
    return { x: ((x - target.x) / target.width) * width, y: ((y - target.y) / target.height) * height };
  };
  const places = scene.places.map((place) => ({
    ...place,
    ...toScreen(place.at),
    text: place.quiet ? '' : place.disputed ? `${place.name} ?` : place.name,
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
  const carrier = ({ x, y }: { x: number; y: number }) => ({
    className: styles.carry,
    'data-u': x / width,
    'data-v': y / height,
    style: { transform: carry(x / width, y / height) },
  });
  const whole = { x: 0, y: 0, width: sheet.width, height: sheetHeight(sheet) };

  return (
    <div
      ref={(node) => {
        ref.current = node;
        root.current = node;
      }}
      className={cx(styles.map, scene.aspect < 1 && styles.portrait, calm && styles.calm, frame && styles.free)}
      data-map-tone={tone}
      style={frame ? undefined : { aspectRatio: scene.aspect }}
        // A picture hides what is inside it from screen readers, buttons included.
      role={onPlace ? 'group' : 'img'}
      aria-label={scene.summary}
    >
      {failed && <p className={styles.failed}>Карта не завантажилась.</p>}
      {vector && (
        <div
          ref={layer}
          className={cx(styles.camera, moving && styles.moving)}
          // A free camera's transform belongs to `show`.
          style={moving ? { transform: frameTransform(settled, target) } : undefined}
        >
        <svg className={styles.canvas} viewBox={`${settled.x} ${settled.y} ${settled.width} ${settled.height}`} aria-hidden>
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
                className={cx(styles.blob, styles[`blob${index % 3}`], scene.highlight?.includes(realm) && styles.lit)}
                mask={`url(#${id}${realm})`}
                {...realms[realm]}
              />
            ))}
            <path className={styles.rivers} d={vector.rivers} />
            {scene.rivers?.map((river) => vector.named[river] && <path key={river} className={styles.rivers} d={vector.named[river]} />)}
            {scene.highlight?.map(
              (river) =>
                vector.named[river] && (
                  <g key={river} data-river={river}>
                    <path className={styles.litGlow} d={vector.named[river]} />
                    <path className={styles.litRiver} d={vector.named[river]} />
                  </g>
                ),
            )}
            <path className={styles.lakes} d={vector.lakes} />
            <path className={styles.approximate} d={vector.approximateCoast} />
          </g>
        </svg>
        <svg
          className={styles.canvas}
          viewBox={`${settled.x} ${settled.y} ${settled.width} ${settled.height}`}
          // Its own layer only while a line grows.
          onAnimationStart={(event) => event.currentTarget.classList.add(styles.growing)}
          onAnimationEnd={(event) => event.currentTarget.classList.remove(styles.growing)}
          aria-hidden
        >
          <g clipPath={frame ? `url(#${id}sheet)` : undefined}>
            {/* The way of this step lies over the faded ones. */}
            {[...scene.routes].sort((a, b) => Number(b.past ?? false) - Number(a.past ?? false)).map((route) => {
              const legs = route.legs.map((leg) => ({ ...leg, d: smoothPath(leg.points.map((p) => project(sheet, p))) }));
              const draws = !calm && drawing?.includes(route.id);
              return (
                <g
                  key={route.id}
                  className={cx(route.past && styles.pastRoute, route.double && styles.doubleRoute)}
                  mask={draws ? `url(#${id}draw-${route.id})` : undefined}
                >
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
                  {route.double &&
                    legs.map((leg) => (
                      <path key={`core ${leg.d}`} className={cx(styles.routeCore, leg.probable && styles.probable)} d={leg.d} />
                    ))}
                </g>
              );
            })}
          </g>
        </svg>
        </div>
      )}
      {vector && (
        <div className={styles.overlay} aria-hidden={onPlace ? undefined : true}>
          {texts.map((text, i) => {
            const spot = layout.texts[i];
            return (
              spot && (
                <div key={`${text.name} ${text.at}`} {...carrier(spot)} aria-hidden>
                  <span className={cx(styles.text, styles[text.kind], text.lit && styles.litText)}>{text.name}</span>
                </div>
              )
            );
          })}
          {places.map((place, i) => {
            // Off the screen: a free camera may bring it in before the next redraw, so
            // it is drawn, but there is nothing to tab to.
            const outside = place.x < 0 || place.y < 0 || place.x > width || place.y > height;
            if (outside ? !frame || place.extra : !layout.shown[i]) return null;
            const side = outside ? (place.side ?? 'right') : layout.places[i];
            const className = cx(
              styles.place,
              place.main && styles.main,
              place.disputed && styles.disputed,
              place.quiet && styles.quiet,
              place.mark && styles[place.mark],
            );
            const gap = { '--gap': `${labelGap(place)}px` } as CSSProperties;
            const inside = (
              <>
                <span className={styles.dot} />
                {side && place.text && <span className={cx(styles.label, styles[side])}>{place.text}</span>}
              </>
            );
            return (
              <div key={place.id} {...carrier(place)}>
                {onPlace ? (
                  <button
                    type="button"
                    className={cx(className, styles.button)}
                    style={gap}
                    aria-label={place.ariaLabel ?? `${place.name}: про це місце`}
                    tabIndex={outside ? -1 : undefined}
                    aria-hidden={outside || undefined}
                    onClick={(event) => press(place.id, event)}
                  >
                    <span className={styles.anchor} data-place={place.id}>
                      {inside}
                    </span>
                  </button>
                ) : (
                  <span className={className} style={gap}>
                    {inside}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
