/**
 * Puts map labels where they do not cover each other (docs/BIBLE_MAPS.md §4.5).
 * Sizes are estimated from the text, in screen pixels, to match MapView.module.css.
 */

/** Where the label sits relative to its point. */
export type Side = 'left' | 'right' | 'top' | 'bottom' | 'corner';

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
}

export interface TextLabel {
  x: number;
  y: number;
  text: string;
  kind: TextKind;
}

export interface Layout {
  /** Per place: the side of its label, or null when there is no room for it. */
  places: (Side | null)[];
  texts: boolean[];
  boxes: Box[];
}

const SIDES: Side[] = ['right', 'top', 'bottom', 'left', 'corner'];
const GAP = 7;
/** Average glyph width in ems, a little generous for Cyrillic. */
const GLYPH = 0.58;

function placeBox({ x, y, text, main }: PlaceLabel, side: Side): Box {
  const size = main ? 14 : 12;
  const width = text.length * size * GLYPH;
  const height = size * 1.1;
  const left = { left: x - GAP - width, right: x + GAP, top: x - width / 2, bottom: x - width / 2, corner: x - 6 }[side];
  const top = { left: y - height / 2, right: y - height / 2, top: y - GAP - height, bottom: y + GAP, corner: y - GAP - height }[side];
  return { left, top, right: left + width, bottom: top + height };
}

function textBox({ x, y, text, kind }: TextLabel, portrait: boolean): Box {
  const size = { realm: 12, sea: 13, water: 11 }[kind];
  const em = kind === 'realm' ? 0.68 + 0.22 : GLYPH * 0.9;
  const full = text.length * size * em;
  const limit = kind === 'water' ? 5.5 * size : kind === 'sea' && portrait ? 4.5 * size : full;
  const lines = Math.ceil(full / limit - 0.01);
  const width = Math.min(full, limit);
  const height = lines * size * 1.1;
  return { left: x - width / 2, top: y - height / 2, right: x + width / 2, bottom: y + height / 2 };
}

export const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export function layoutLabels(width: number, height: number, places: PlaceLabel[], texts: TextLabel[]): Layout {
  const inside = (box: Box) => box.left >= 0 && box.top >= 0 && box.right <= width && box.bottom <= height;
  const visible = ({ x, y }: { x: number; y: number }) => x >= 0 && y >= 0 && x <= width && y <= height;
  const dots: Box[] = places.map(({ x, y }) => ({ left: x - 5, top: y - 5, right: x + 5, bottom: y + 5 }));
  const taken: Box[] = [];
  const free = (box: Box, own?: Box) => inside(box) && !taken.some((t) => overlaps(box, t)) && !dots.some((d) => d !== own && overlaps(box, d));

  const sides: (Side | null)[] = places.map(() => null);
  // The main place picks first, the rest in the order the lesson lists them.
  const order = places.map((_, i) => i).sort((a, b) => Number(places[b].main ?? false) - Number(places[a].main ?? false));
  for (const i of order) {
    const place = places[i];
    if (!visible(place)) continue;
    const preferred = place.side ? [place.side, ...SIDES.filter((s) => s !== place.side)] : SIDES;
    const side = preferred.find((s) => free(placeBox(place, s), dots[i]));
    if (!side) continue;
    sides[i] = side;
    taken.push(placeBox(place, side));
  }

  const shown = texts.map((text) => {
    const box = textBox(text, width < height);
    if (!free(box)) return false;
    taken.push(box);
    return true;
  });

  return { places: sides, texts: shown, boxes: taken };
}
