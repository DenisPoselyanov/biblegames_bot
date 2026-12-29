/**
 * Web Mercator for the Bible map sheets (docs/BIBLE_MAPS.md §4.1). The build
 * script and the client share this file, so a place lands on the same pixel of
 * the relief picture and of the vector layer.
 */

/** `[longitude, latitude]` in degrees. */
export type LonLat = readonly [number, number];
export type Point = readonly [number, number];

export interface Sheet {
  id: string;
  west: number;
  south: number;
  east: number;
  north: number;
  /** Width in sheet pixels; the height follows from the projection. */
  width: number;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + toRadians(lat) / 2));
const inverseMercatorY = (y: number) => ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;

/** Sheet pixels per radian. */
const scaleOf = (sheet: Sheet) => sheet.width / toRadians(sheet.east - sheet.west);

export function sheetHeight(sheet: Sheet): number {
  return Math.round((mercatorY(sheet.north) - mercatorY(sheet.south)) * scaleOf(sheet));
}

export function project(sheet: Sheet, [lon, lat]: LonLat): Point {
  const scale = scaleOf(sheet);
  return [toRadians(lon - sheet.west) * scale, (mercatorY(sheet.north) - mercatorY(lat)) * scale];
}

export function unproject(sheet: Sheet, [x, y]: Point): LonLat {
  const scale = scaleOf(sheet);
  return [sheet.west + (x / scale) * (180 / Math.PI), inverseMercatorY(mercatorY(sheet.north) - y / scale)];
}

export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The part of a sheet a map shows: the smallest frame of the given aspect
 * (width / height) that holds the box, kept inside the sheet.
 */
export function frameFor(sheet: Sheet, [west, south, east, north]: readonly [number, number, number, number], aspect: number): Frame {
  const [left, top] = project(sheet, [west, north]);
  const [right, bottom] = project(sheet, [east, south]);
  const sheetWidth = sheet.width;
  const height = sheetHeight(sheet);
  const width = Math.min(Math.max(right - left, (bottom - top) * aspect), sheetWidth, height * aspect);
  const frameHeight = width / aspect;
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0));
  return {
    x: clamp((left + right - width) / 2, sheetWidth - width),
    y: clamp((top + bottom - frameHeight) / 2, height - frameHeight),
    width,
    height: frameHeight,
  };
}
