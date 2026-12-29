/**
 * A map drawn from a prebuilt sheet (docs/BIBLE_MAPS.md §4): relief picture,
 * vector shores and rivers, soft realm blobs, routes, and HTML labels that keep
 * one size on every screen.
 */
import { useEffect, useId, useState, type CSSProperties } from 'react';
import { cx } from '../../../components/ui';
import { frameFor, project, sheetHeight, type Frame, type LonLat, type Point, type Sheet } from '../../../lib/maps/projection';
import { SHEETS } from '../../../lib/maps/sheets';
import type { MapPlace, SampleMap, Side } from './sampleMaps';
import styles from './BibleMap.module.css';

export type MapTone = 'light' | 'dark';

interface VectorSheet {
  land: string;
  lakes: string;
  rivers: string;
  approximateCoast: string;
}

const vectors = import.meta.glob<VectorSheet>('../../../assets/maps/vector-*.json', { import: 'default' });
const pictures = import.meta.glob<string>('../../../assets/maps/*.webp', { eager: true, query: '?url', import: 'default' });
const realmBoxes = import.meta.glob<Record<string, Frame>>('../../../assets/maps/realms.json', {
  eager: true,
  import: 'default',
});

const picture = (name: string) => pictures[`../../../assets/maps/${name}.webp`];
const realms = Object.values(realmBoxes)[0] ?? {};

/** A smooth line through the points (Catmull-Rom as cubic Béziers). */
function smoothPath(points: Point[]): string {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    const k = 1 / 7;
    d += `C${p1[0] + (p2[0] - p0[0]) * k} ${p1[1] + (p2[1] - p0[1]) * k} ${p2[0] - (p3[0] - p1[0]) * k} ${
      p2[1] - (p3[1] - p1[1]) * k
    } ${p2[0]} ${p2[1]}`;
  }
  return d;
}

function at(sheet: Sheet, frame: Frame, lonlat: LonLat): CSSProperties {
  const [x, y] = project(sheet, lonlat);
  return { left: `${((x - frame.x) / frame.width) * 100}%`, top: `${((y - frame.y) / frame.height) * 100}%` };
}

const sideClass: Record<Side, string> = {
  left: styles.left,
  right: styles.right,
  top: styles.top,
  bottom: styles.bottom,
  corner: styles.corner,
};

function Place({ place, style }: { place: MapPlace; style: CSSProperties }) {
  return (
    <span className={cx(styles.place, place.main && styles.main, place.disputed && styles.disputed)} style={style}>
      <span className={styles.dot} aria-hidden />
      <span className={cx(styles.label, sideClass[place.side])}>
        {place.name}
        {place.disputed && ' ?'}
      </span>
    </span>
  );
}

export function BibleMap({ map, tone }: { map: SampleMap; tone: MapTone }) {
  const sheet = SHEETS[map.sheet];
  const frame = frameFor(sheet, map.box, map.aspect);
  const id = useId();
  const [vector, setVector] = useState<VectorSheet | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = vectors[`../../../assets/maps/vector-${map.sheet}.json`];
    (load ? load() : Promise.reject(new Error('sheet not built'))).then(
      (loaded) => alive && setVector(loaded),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [map.sheet]);

  const summary = `${map.title}. ${map.description} Місця: ${map.places.map((p) => p.name).join(', ')}.`;

  return (
    <div
      className={cx(styles.map, map.aspect < 1 && styles.portrait)}
      data-map-tone={tone}
      style={{ aspectRatio: map.aspect }}
      role="img"
      aria-label={summary}
    >
      {failed && <p className={styles.failed}>Карта не завантажилась.</p>}
      {vector && (
        <svg className={styles.canvas} viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`} aria-hidden>
          <defs>
            <clipPath id={`${id}land`}>
              <path d={vector.land} />
            </clipPath>
            {map.realms.map((realm) => (
              <mask key={realm} id={`${id}${realm}`} maskUnits="userSpaceOnUse" {...realms[realm]}>
                <image href={picture(`realm-${realm}`)} {...realms[realm]} preserveAspectRatio="none" />
              </mask>
            ))}
          </defs>
          <rect className={styles.sea} x={frame.x} y={frame.y} width={frame.width} height={frame.height} />
          {/* The land drawn above hides the inner half, so these read as depth along the shore. */}
          <path className={styles.shallowsWide} d={vector.land} />
          <path className={styles.shallows} d={vector.land} />
          <path className={styles.landFill} d={vector.land} />
          <image
            href={picture(`relief-${sheet.id}-${tone}`)}
            width={sheet.width}
            height={sheetHeight(sheet)}
            clipPath={`url(#${id}land)`}
          />
          {map.realms.map((realm, index) => (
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
          {map.routes.map((route) => {
            const d = smoothPath(route.points.map((point) => project(sheet, point)));
            return (
              <g key={route.id}>
                <path className={styles.routeHalo} d={d} />
                <path
                  className={cx(styles.route, route.tone === 'alt' && styles.routeAlt, route.probable && styles.probable)}
                  d={d}
                />
              </g>
            );
          })}
        </svg>
      )}
      {vector && (
        <div className={styles.overlay} aria-hidden>
          {map.texts.map((text) => (
            <span key={text.name} className={cx(styles.text, styles[text.kind])} style={at(sheet, frame, text.at)}>
              {text.name}
            </span>
          ))}
          {map.places.map((place) => (
            <Place key={place.name} place={place} style={at(sheet, frame, place.at)} />
          ))}
        </div>
      )}
    </div>
  );
}
