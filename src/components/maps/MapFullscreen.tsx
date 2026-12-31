/**
 * The map over the whole screen (docs/BIBLE_MAPS.md §4.5): drag, pinch, «+», «−»,
 * «на весь кадр» and the sources. The camera opens where the view says, else on
 * the lesson's frame, and never leaves the sheet.
 */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useOverlayDismiss } from '../../hooks/useOverlayDismiss';
import { frameFor, project, sheetHeight, type Frame, type Point } from '../../lib/maps/projection';
import { SHEETS } from '../../lib/maps/sheets';
import { holdVerticalSwipes } from '../../lib/telegram';
import { IconButton } from '../ui/IconButton';
import { clampFrame, containFrame, glide, openFrame, panFrame, throwSpeed, zoomFrame, type Sample } from './mapCamera';
import { MapCredits } from './MapCredits';
import { MapLegend } from './MapLegend';
import { MapView, type MapCamera, type MapScene, type MapTone } from './MapView';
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
  calm = false,
}: {
  scene: MapScene;
  tone: MapTone;
  onPlace: (id: string, near: string[]) => void;
  onClose: () => void;
  /** A place card lies over the map: it owns Escape, Back and the focus. */
  covered: boolean;
  /** Minimal motion: the map stops where the finger leaves it. */
  calm?: boolean;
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

  // While a hand is on the map the camera lives here and moves the drawn layer;
  // React hears of it once it rests.
  const camera = useRef<MapCamera>(null);
  const live = useRef(frame);
  const paint = useRef(0);
  const rest = useRef(0);
  const fling = useRef(0);
  const pointers = useRef(new Map<number, Point>());
  const samples = useRef<Sample[]>([]);
  const box = useRef<DOMRect | null>(null);
  const travelled = useRef(0);
  const dragged = useRef(false);
  const pinched = useRef(false);

  const { x, y, width, height } = frame;
  useLayoutEffect(() => {
    live.current = { x, y, width, height };
  }, [x, y, width, height]);

  const stop = () => {
    window.clearTimeout(rest.current);
    cancelAnimationFrame(fling.current);
    fling.current = 0;
  };
  useEffect(
    () => () => {
      window.clearTimeout(rest.current);
      cancelAnimationFrame(fling.current);
      cancelAnimationFrame(paint.current);
    },
    [],
  );

  const commit = () => {
    // The drawn layer is brought to the same frame first: the redraw may turn out to be none.
    camera.current?.preview(live.current);
    setMoved({ aspect, frame: live.current });
  };
  const settle = (delay: number) => {
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(commit, delay);
  };

  const change = (make: (from: Frame) => Frame) => {
    live.current = clampFrame(make(live.current), bounds);
    if (paint.current) return;
    paint.current = requestAnimationFrame(() => {
      paint.current = 0;
      camera.current?.preview(live.current);
    });
  };

  const local = (clientX: number, clientY: number): Point => {
    const at = box.current ?? stage!.getBoundingClientRect();
    return [(clientX - at.left) / at.width, (clientY - at.top) / at.height];
  };

  const down = (event: ReactPointerEvent) => {
    const gliding = fling.current !== 0;
    stop();
    if (pointers.current.size === 0) {
      travelled.current = 0;
      // A touch that stops a gliding map is not a tap on a place.
      dragged.current = gliding;
      pinched.current = false;
      samples.current = [];
      box.current = stage!.getBoundingClientRect();
    } else pinched.current = true;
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
    dragged.current = true;
    // Only now: capturing on the way down would swallow taps on places.
    if (!stage!.hasPointerCapture?.(event.pointerId)) stage!.setPointerCapture?.(event.pointerId);
    if (!other) {
      samples.current = [...samples.current.slice(-7), [event.timeStamp, now[0], now[1]]];
      change((from) => panFrame(from, (now[0] - before[0]) / size.width, (now[1] - before[1]) / size.height));
      return;
    }
    // Two fingers: the point between them stays under them while they spread.
    const was = Math.hypot(before[0] - other[0], before[1] - other[1]);
    const is = Math.hypot(now[0] - other[0], now[1] - other[1]);
    const middle = local((now[0] + other[0]) / 2, (now[1] + other[1]) / 2);
    change((from) =>
      panFrame(
        zoomFrame(from, was > 0 ? is / was : 1, middle, limits),
        (now[0] - before[0]) / 2 / size.width,
        (now[1] - before[1]) / 2 / size.height,
      ),
    );
  };

  /** The map goes on for a moment after a throw, and stands at the edge of the sheet. */
  const throwFrom = (speed: Point) => {
    let velocity = speed;
    let last = performance.now();
    const step = (time: number) => {
      const next = glide(velocity, Math.max(0, time - last));
      last = time;
      velocity = next.speed;
      const before = live.current;
      live.current = clampFrame(panFrame(before, next.move[0] / size!.width, next.move[1] / size!.height), bounds);
      camera.current?.preview(live.current);
      const stands = before.x === live.current.x && before.y === live.current.y && time > last;
      if ((velocity[0] || velocity[1]) && !stands) {
        fling.current = requestAnimationFrame(step);
        return;
      }
      fling.current = 0;
      commit();
    };
    fling.current = requestAnimationFrame(step);
  };

  const up = (event: ReactPointerEvent) => {
    if (!pointers.current.delete(event.pointerId) || pointers.current.size > 0 || !dragged.current) return;
    const thrown =
      event.type === 'pointerup' && !pinched.current && size && !calm && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const speed = thrown ? throwSpeed(samples.current, event.timeStamp) : null;
    if (speed && (speed[0] || speed[1])) throwFrom(speed);
    // A moment's grace: another swipe may follow before anything is redrawn.
    else settle(120);
  };

  /** Buttons and «на весь кадр» redraw at once. */
  const jump = (to: (from: Frame) => Frame) => {
    stop();
    live.current = clampFrame(to(live.current), bounds);
    commit();
  };
  const zoom = (factor: number) => jump((from) => zoomFrame(from, factor, [0.5, 0.5], limits));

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
          stop();
          box.current = null;
          const at = local(event.clientX, event.clientY);
          change((from) => zoomFrame(from, event.deltaY < 0 ? 1.15 : 1 / 1.15, at, limits));
          settle(150);
        }}
      >
        {size && <MapView scene={{ ...scene, aspect }} tone={tone} frame={frame} camera={camera} onPlace={onPlace} calm />}
      </div>
      <IconButton className={styles.close} icon="close" label="Закрити карту" variant="surface" onClick={onClose} />
      <div className={styles.zoom}>
        <IconButton icon="plus" label="Наблизити" variant="surface" disabled={frame.width <= limits.min} onClick={() => zoom(STEP)} />
        <IconButton icon="minus" label="Віддалити" variant="surface" disabled={frame.width >= limits.max} onClick={() => zoom(1 / STEP)} />
        <IconButton icon="maximize" label="На весь кадр" variant="surface" onClick={() => jump(() => whole)} />
      </div>
      <div className={styles.foot}>
        <MapLegend routes={scene.routes} tone={tone} />
        <MapCredits />
      </div>
    </div>,
    document.body,
  );
}
