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
