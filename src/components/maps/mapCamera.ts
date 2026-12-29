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
