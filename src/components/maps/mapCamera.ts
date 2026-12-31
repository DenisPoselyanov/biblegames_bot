/** Pure frame math of the map camera, in sheet pixels. */
import type { Frame, Point } from '../../lib/maps/projection';

export const FOCUS_ZOOM = 1.5;

/** The frame brought closer to a point, never leaving the frame it came from. */
export function focusFrame(base: Frame, [x, y]: Point, zoom = FOCUS_ZOOM): Frame {
  const width = base.width / zoom;
  const height = base.height / zoom;
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
  return {
    x: clamp(x - width / 2, base.x, base.x + base.width - width),
    y: clamp(y - height / 2, base.y, base.y + base.height - height),
    width,
    height,
  };
}

/** A finger covers this much around the tap, in screen pixels: half of a 44 px target. */
export const FINGER = 22;

/**
 * The places a tap could have meant, nearest first. Targets of close places
 * overlap, so the one on top is not always the one aimed at.
 */
export function underFinger(tap: Point, spots: Array<[id: string, at: Point]>, radius = FINGER): string[] {
  return spots
    .map(([id, [x, y]]) => ({ id, far: Math.hypot(x - tap[0], y - tap[1]) }))
    .filter((spot) => spot.far <= radius)
    .sort((a, b) => a.far - b.far)
    .map((spot) => spot.id);
}

/** The CSS transform that makes a picture drawn for `from` look like `to`. */
export function frameTransform(from: Frame, to: Frame): string {
  const x = ((from.x - to.x) / to.width) * 100;
  const y = ((from.y - to.y) / to.height) * 100;
  return `translate(${x}%, ${y}%) scale(${from.width / to.width})`;
}

/** The frame widened or heightened to another shape, around the same centre. */
export function containFrame(base: Frame, aspect: number): Frame {
  const width = Math.max(base.width, base.height * aspect);
  const height = width / aspect;
  return { x: base.x + (base.width - width) / 2, y: base.y + (base.height - height) / 2, width, height };
}

/** Keeps the frame on the sheet; a side longer than the sheet is centred on it. */
export function clampFrame(frame: Frame, sheet: { width: number; height: number }): Frame {
  const place = (start: number, size: number, limit: number) =>
    size >= limit ? (limit - size) / 2 : Math.min(Math.max(start, 0), limit - size);
  return {
    ...frame,
    x: place(frame.x, frame.width, sheet.width),
    y: place(frame.y, frame.height, sheet.height),
  };
}

/**
 * Zooms around a point of the frame, given as fractions of its sides.
 * `factor` above 1 comes closer; the width stays between `min` and `max`.
 */
export function zoomFrame(frame: Frame, factor: number, [fx, fy]: Point, { min, max }: { min: number; max: number }): Frame {
  const width = Math.min(Math.max(frame.width / factor, min), max);
  const height = (width * frame.height) / frame.width;
  return {
    x: frame.x + fx * (frame.width - width),
    y: frame.y + fy * (frame.height - height),
    width,
    height,
  };
}

/** Moves the picture with the finger: distances as fractions of the frame's sides. */
export function panFrame(frame: Frame, dx: number, dy: number): Frame {
  return { ...frame, x: frame.x - dx * frame.width, y: frame.y - dy * frame.height };
}

/**
 * The frame that fills a screen from top to bottom around a point, as far as the
 * sheet goes; the whole frame when that would not come any closer.
 */
export function openFrame(whole: Frame, [x, y]: Point, sheet: { width: number; height: number }): Frame {
  const height = Math.min(sheet.height, whole.height);
  const width = (height * whole.width) / whole.height;
  return clampFrame({ x: x - width / 2, y: y - height / 2, width, height }, sheet);
}

/**
 * Where a point of one frame, as fractions of its sides, lies in another: how the
 * labels follow a camera that has moved on from the frame they were laid out in.
 */
export function carried([u, v]: Point, from: Frame, to: Frame): Point {
  return [(from.x + u * from.width - to.x) / to.width, (from.y + v * from.height - to.y) / to.height];
}

/** A finger's position on the screen at a moment in milliseconds. */
export type Sample = [t: number, x: number, y: number];

/** Only the last moments before the release say how fast the map was thrown. */
const THROW_WINDOW = 100;
/** Time in which a thrown map loses most of its speed. */
const GLIDE_TIME = 260;
/** Slower than this, in screen pixels per millisecond, the map stands. */
const REST = 0.03;
const FASTEST = 3;

/** Speed of the finger as it left, in pixels per millisecond; zero if it had stopped. */
export function throwSpeed(samples: readonly Sample[], released: number): Point {
  const recent = samples.filter(([t]) => released - t <= THROW_WINDOW);
  if (recent.length < 2) return [0, 0];
  const [t0, x0, y0] = recent[0];
  const [t1, x1, y1] = recent[recent.length - 1];
  if (t1 <= t0) return [0, 0];
  const vx = (x1 - x0) / (t1 - t0);
  const vy = (y1 - y0) / (t1 - t0);
  const speed = Math.hypot(vx, vy);
  if (speed < REST * 4) return [0, 0];
  const cap = Math.min(1, FASTEST / speed);
  return [vx * cap, vy * cap];
}

/** One step of the glide after a throw: how far it goes in `dt` and what speed is left. */
export function glide([vx, vy]: Point, dt: number): { move: Point; speed: Point } {
  const left = Math.exp(-dt / GLIDE_TIME);
  const travelled = GLIDE_TIME * (1 - left);
  const speed: Point = [vx * left, vy * left];
  return {
    move: [vx * travelled, vy * travelled],
    speed: Math.hypot(...speed) < REST ? [0, 0] : speed,
  };
}
