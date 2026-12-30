import type { Sheet } from './projection';

/** The sheets built so far; the rest of docs/BIBLE_MAPS.md §4.1 comes with their periods. */
export const SHEETS = {
  world: { id: 'world', west: -10, south: 12, east: 60, north: 47, width: 2048 },
  'near-east': { id: 'near-east', west: 24, south: 24, east: 50, north: 42, width: 2048 },
  aegean: { id: 'aegean', west: 10, south: 30, east: 37, north: 43, width: 2048 },
  exodus: { id: 'exodus', west: 29, south: 27, east: 37, north: 33, width: 1600 },
  israel: { id: 'israel', west: 34, south: 29, east: 37, north: 34, width: 1400 },
  galilee: { id: 'galilee', west: 35.05, south: 32.45, east: 36, north: 33.4, width: 1300 },
} as const satisfies Record<string, Sheet>;

export type SheetId = keyof typeof SHEETS;
