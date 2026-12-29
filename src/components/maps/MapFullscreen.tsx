/**
 * The map over the whole screen (docs/BIBLE_MAPS.md §4.5): drag, pinch, «+», «−»,
 * «на весь кадр» and the sources. The camera opens where the view says, else on
 * the lesson's frame, and never leaves the sheet.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useOverlayDismiss } from '../../hooks/useOverlayDismiss';
import { frameFor, project, sheetHeight, type Frame, type Point } from '../../lib/maps/projection';
import { SHEETS } from '../../lib/maps/sheets';
import { holdVerticalSwipes } from '../../lib/telegram';
import { IconButton } from '../ui/IconButton';
import { clampFrame, containFrame, openFrame, panFrame, zoomFrame } from './mapCamera';
import { MapCredits } from './MapCredits';
import { MapLegend } from './MapLegend';
import { MapView, type MapScene, type MapTone } from './MapView';
import styles from './MapFullscreen.module.css';

/** Sheet pixels across the screen at the closest zoom: further in, the relief blurs. */
const CLOSEST = 160;
const STEP = 1.6;
/** A finger that moved this far is dragging, not tapping. */
const SLOP = 6;

function useStage() {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    if (!node) return undefined;
    const measure = () => node.clientWidth && node.clientHeight && setSize({ width: node.clientWidth, height: node.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, node, size] as const;
}

export function MapFullscreen({
  scene,
  tone,
  onPlace,
  onClose,
  covered,
}: {
  scene: MapScene;
  tone: MapTone;
  onPlace: (id: string) => void;
  onClose: () => void;
  /** A place card lies over the map: it owns Escape, Back and the focus. */
  covered: boolean;
}) {
  const sheet = SHEETS[scene.sheet];
  const [setStage, stage, size] = useStage();
  const aspect = size ? size.width / size.height : scene.aspect;
  const contained = containFrame(frameFor(sheet, scene.box, scene.aspect), aspect);
  const limits = { min: Math.min(CLOSEST, contained.width), max: contained.width };
  const bounds = { width: sheet.width, height: sheetHeight(sheet) };
  const whole = clampFrame(contained, bounds);
  const opening = scene.openAt ? openFrame(contained, project(sheet, scene.openAt), bounds) : whole;
  // Where the reader has taken the camera. Turning the phone starts over.
  const [moved, setMoved] = useState<{ aspect: number; frame: Frame } | null>(null);
  const frame = moved?.aspect === aspect ? moved.frame : opening;

  const dialog = useFocusTrap(!covered);
  useBodyScrollLock(true);
  useOverlayDismiss(!covered, onClose);
  useEffect(() => holdVerticalSwipes(), []);

  const change = (make: (from: Frame) => Frame) =>
    setMoved((from) => ({ aspect, frame: clampFrame(make(from?.aspect === aspect ? from.frame : opening), bounds) }));

  const pointers = useRef(new Map<number, Point>());
  const travelled = useRef(0);
  const dragged = useRef(false);

  const local = (event: { clientX: number; clientY: number }): Point => {
    const box = stage!.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
  };

  const down = (event: ReactPointerEvent) => {
    if (pointers.current.size === 0) {
      travelled.current = 0;
      dragged.current = false;
    }
    pointers.current.set(event.pointerId, [event.clientX, event.clientY]);
  };

  const move = (event: ReactPointerEvent) => {
    const before = pointers.current.get(event.pointerId);
    if (!before || !size) return;
    const now: Point = [event.clientX, event.clientY];
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, now);
    travelled.current += Math.hypot(now[0] - before[0], now[1] - before[1]);
    if (!other && travelled.current < SLOP) return;
    if (!dragged.current) {
      dragged.current = true;
      // Only now: capturing on the way down would swallow taps on places.
      stage!.setPointerCapture?.(event.pointerId);
    }
    if (!other) {
      change((from) => panFrame(from, (now[0] - before[0]) / size.width, (now[1] - before[1]) / size.height));
      return;
    }
    // Two fingers: the point between them stays under them while they spread.
    const was = Math.hypot(before[0] - other[0], before[1] - other[1]);
    const is = Math.hypot(now[0] - other[0], now[1] - other[1]);
    const middle = local({ clientX: (now[0] + other[0]) / 2, clientY: (now[1] + other[1]) / 2 });
    change((from) =>
      panFrame(
        zoomFrame(from, was > 0 ? is / was : 1, middle, limits),
        (now[0] - before[0]) / 2 / size.width,
        (now[1] - before[1]) / 2 / size.height,
      ),
    );
  };

  const up = (event: ReactPointerEvent) => {
    pointers.current.delete(event.pointerId);
  };

  const zoom = (factor: number) => change((from) => zoomFrame(from, factor, [0.5, 0.5], limits));

  return createPortal(
    <div ref={dialog} className={styles.screen} role="dialog" aria-modal="true" aria-label="Карта на весь екран">
      <div
        ref={setStage}
        className={styles.stage}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={(event) => !dragged.current && up(event)}
        onClickCapture={(event) => dragged.current && event.stopPropagation()}
        onWheel={(event) => {
          const at = local(event);
          change((from) => zoomFrame(from, event.deltaY < 0 ? 1.15 : 1 / 1.15, at, limits));
        }}
      >
        {size && <MapView scene={{ ...scene, aspect }} tone={tone} frame={frame} onPlace={onPlace} calm />}
      </div>
      <IconButton className={styles.close} icon="close" label="Закрити карту" variant="surface" onClick={onClose} />
      <div className={styles.zoom}>
        <IconButton icon="plus" label="Наблизити" variant="surface" disabled={frame.width <= limits.min} onClick={() => zoom(STEP)} />
        <IconButton icon="minus" label="Віддалити" variant="surface" disabled={frame.width >= limits.max} onClick={() => zoom(1 / STEP)} />
        <IconButton icon="maximize" label="На весь кадр" variant="surface" onClick={() => change(() => whole)} />
      </div>
      <div className={styles.foot}>
        <MapLegend routes={scene.routes} tone={tone} />
        <MapCredits />
      </div>
    </div>,
    document.body,
  );
}
