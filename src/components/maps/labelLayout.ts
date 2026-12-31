/**
 * Puts map labels where they cover neither each other, nor a point, nor a route
 * (docs/BIBLE_MAPS.md §4.5). Sizes are estimated from the text, in screen
 * pixels, to match MapView.module.css.
 */
import type { Point } from '../../lib/maps/projection';

/** Where the label sits relative to its point. */
export type Side = 'left' | 'right' | 'top' | 'bottom' | 'corner' | 'cornerLeft' | 'under' | 'underLeft';

export type TextKind = 'realm' | 'sea' | 'water';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PlaceLabel {
  x: number;
  y: number;
  text: string;
  main?: boolean;
  /** Tried first. */
  side?: Side;
  /** Shown only with a name, and clear of the others' touch targets. */
  extra?: boolean;
  disputed?: boolean;
  quiet?: boolean;
  mark?: string;
}

/** How far the drawn dot reaches, its ring included: matches MapView.module.css. */
export function dotRadius({ main, disputed, quiet, mark }: Pick<PlaceLabel, 'main' | 'disputed' | 'quiet' | 'mark'>): number {
  if (mark || (quiet && !main)) return 8;
  return main || disputed ? 7 : 5;
}

/** From the point to its label. */
export const labelGap = (place: Parameters<typeof dotRadius>[0]) => dotRadius(place) + 2;

export interface TextLabel {
  x: number;
  y: number;
  text: string;
  kind: TextKind;
  /** A lit land's name is drawn larger and bolder. */
  lit?: boolean;
}

export interface Layout {
  /** Per place: the side of its label, or null when there is no room for it. */
  places: (Side | null)[];
  /** Per place: whether its point is shown at all. */
  shown: boolean[];
  /** Per name of a sea or a land: where it went, or null. */
  texts: ({ x: number; y: number } | null)[];
  boxes: Box[];
}

const SIDES: Side[] = ['right', 'top', 'bottom', 'left', 'corner', 'cornerLeft', 'under', 'underLeft'];
/** Touch targets of two points this far apart do not overlap. */
const TAP = 44;
/** Average glyph width in ems, measured in Chrome and rounded up. */
const GLYPH = 0.62;
/** The same for the serif names: italic seas and waters, spaced capitals of lands. */
const SERIF: Record<TextKind, number> = { realm: 0.88, sea: 0.57, water: 0.93 };
/** Kept between a label and a route line. */
const LINE_GAP = 1;

/** How far a name may move from its spot: a land's name has to stay on its land. */
const REACH: Record<TextKind, number> = { realm: 40, sea: 80, water: 48 };

function placeBox(place: PlaceLabel, side: Side): Box {
  const { x, y, text, main } = place;
  const gap = labelGap(place);
  const size = main ? 14 : 12;
  const width = text.length * size * GLYPH;
  const height = size * 1.1;
  const above = y - gap - height;
  const [left, top] = {
    left: [x - gap - width, y - height / 2],
    right: [x + gap, y - height / 2],
    top: [x - width / 2, above],
    bottom: [x - width / 2, y + gap],
    corner: [x - 6, above],
    cornerLeft: [x + 6 - width, above],
    under: [x - 6, y + gap],
    underLeft: [x + 6 - width, y + gap],
  }[side];
  return { left, top, right: left + width, bottom: top + height };
}

function textBox({ x, y, text, kind, lit }: TextLabel, portrait: boolean): Box {
  const size = { realm: lit ? 12 : 11, sea: 13, water: 11 }[kind];
  const full = text.length * size * SERIF[kind];
  // Waters, and seas on a narrow sheet, have a fixed width and wrap inside it.
  const fixed = kind === 'water' ? 5.5 * size : kind === 'sea' && portrait ? 4.5 * size : null;
  const lines = fixed ? Math.max(1, Math.ceil(full / fixed - 0.05)) : 1;
  const width = fixed ?? full;
  const height = lines * size * 1.15;
  return { left: x - width / 2, top: y - height / 2, right: x + width / 2, bottom: y + height / 2 };
}

export const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Whether the segment from a to b passes through the box (Liang–Barsky). */
export function crosses(box: Box, [ax, ay]: Point, [bx, by]: Point): boolean {
  let enter = 0;
  let leave = 1;
  const edges = [
    [ax - bx, ax - box.left],
    [bx - ax, box.right - ax],
    [ay - by, ay - box.top],
    [by - ay, box.bottom - ay],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
    } else if (p < 0) enter = Math.max(enter, q / p);
    else leave = Math.min(leave, q / p);
  }
  return enter <= leave;
}

export const crossesLine = (box: Box, line: Point[]) => {
  const padded = { left: box.left - LINE_GAP, top: box.top - LINE_GAP, right: box.right + LINE_GAP, bottom: box.bottom + LINE_GAP };
  return line.some((point, i) => i > 0 && crosses(padded, line[i - 1], point));
};

/** Offsets to try for a name, nearest first. */
function nudges(reach: number): Point[] {
  const out: Point[] = [];
  for (let dx = -reach; dx <= reach; dx += 8) {
    for (let dy = -reach; dy <= reach; dy += 6) {
      if (Math.hypot(dx, dy) <= reach) out.push([dx, dy]);
    }
  }
  return out.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
}

export function layoutLabels(
  width: number,
  height: number,
  places: PlaceLabel[],
  texts: TextLabel[],
  /** Routes as they are drawn, in the same pixels. */
  lines: Point[][] = [],
): Layout {
  const inside = (box: Box) => box.left >= 0 && box.top >= 0 && box.right <= width && box.bottom <= height;
  const visible = ({ x, y }: { x: number; y: number }) => x >= 0 && y >= 0 && x <= width && y <= height;
  const shown = places.map((place) => !place.extra);
  places.forEach((place, i) => {
    if (!place.extra) return;
    shown[i] = visible(place) && places.every((o, j) => !shown[j] || Math.max(Math.abs(o.x - place.x), Math.abs(o.y - place.y)) >= TAP);
  });
  // A point that is not shown covers nothing.
  const dots: Box[] = places.map((place, i) => {
    const { x, y } = place;
    const r = dotRadius(place);
    return shown[i] ? { left: x - r, top: y - r, right: x + r, bottom: y + r } : { left: 0, top: 0, right: 0, bottom: 0 };
  });
  const taken: Box[] = [];
  const free = (box: Box, own?: Box) =>
    inside(box) &&
    !taken.some((t) => overlaps(box, t)) &&
    !dots.some((d) => d !== own && overlaps(box, d)) &&
    !lines.some((line) => crossesLine(box, line));

  const sides: (Side | null)[] = places.map(() => null);
  // The main place picks first, then the rest in the order the lesson lists them, extras last.
  const rank = (i: number) => (places[i].main ? 0 : places[i].extra ? 2 : 1);
  const order = places.map((_, i) => i).sort((a, b) => rank(a) - rank(b));
  for (const i of order) {
    const place = places[i];
    if (!visible(place) || !shown[i]) continue;
    const preferred = place.side ? [place.side, ...SIDES.filter((s) => s !== place.side)] : SIDES;
    let side = preferred.find((s) => free(placeBox(place, s), dots[i]));
    // The place in focus is never left unnamed: a route may run under its name, and at worst another point.
    if (!side && place.main) {
      const clear = (s: Side) => inside(placeBox(place, s)) && !taken.some((t) => overlaps(placeBox(place, s), t));
      side = preferred.find((s) => clear(s) && !dots.some((d) => d !== dots[i] && overlaps(placeBox(place, s), d))) ?? preferred.find(clear);
    }
    if (!side) {
      if (place.extra) shown[i] = false;
      continue;
    }
    sides[i] = side;
    taken.push(placeBox(place, side));
  }

  const spots = texts.map((text) => {
    for (const [dx, dy] of nudges(REACH[text.kind])) {
      const moved = { ...text, x: text.x + dx, y: text.y + dy };
      const box = textBox(moved, width < height);
      if (!free(box)) continue;
      taken.push(box);
      return { x: moved.x, y: moved.y };
    }
    return null;
  });

  return { places: sides, shown, texts: spots, boxes: taken };
}
