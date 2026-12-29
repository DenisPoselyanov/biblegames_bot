/**
 * Data of the two sample maps (docs/BIBLE_MAPS.md stage 1). Stage 2 moves it to
 * the gazetteer in data/maps/. Points: OpenBible.info Geocoding (CC BY 4.0),
 * names: the Ogienko translation; route lines are schematic.
 */
import type { LonLat } from '../../../lib/maps/projection';
import type { SheetId } from '../../../lib/maps/sheets';

/** Where the label sits relative to its point. */
export type Side = 'left' | 'right' | 'top' | 'bottom' | 'corner';

export interface MapPlace {
  name: string;
  at: LonLat;
  side: Side;
  main?: boolean;
  /** Identification is argued about: «?» and a note below the map. */
  disputed?: boolean;
}

export interface MapText {
  kind: 'realm' | 'sea' | 'water';
  name: string;
  at: LonLat;
}

export interface MapRoute {
  id: string;
  tone: 'main' | 'alt';
  /** Dashed only when the way is a reconstruction (§5 of the plan). */
  probable: boolean;
  label: string;
  points: LonLat[];
}

export interface SampleMap {
  id: string;
  title: string;
  description: string;
  sheet: SheetId;
  /** west, south, east, north */
  box: readonly [number, number, number, number];
  aspect: number;
  realms: string[];
  places: MapPlace[];
  texts: MapText[];
  routes: MapRoute[];
  notes: string[];
}

const gathHepher: LonLat = [35.32, 32.738];
const joppa: LonLat = [34.753, 32.054];
const tarshish: LonLat = [-6.944, 37.272];
const nineveh: LonLat = [43.153, 36.359];

export const SAMPLE_MAPS: SampleMap[] = [
  {
    id: 'jonah',
    title: 'Куди тікав Йона',
    description: 'Господь посилає його в Ніневію, а він пливе в інший бік (Йони 1:1–3).',
    sheet: 'world',
    box: [-10, 27, 50, 45],
    aspect: 1.55,
    realms: ['assyria'],
    places: [
      { name: 'Яфа', at: joppa, side: 'bottom' },
      { name: 'Ніневія', at: nineveh, side: 'top', main: true },
      { name: 'Таршіш', at: tarshish, side: 'corner', disputed: true },
    ],
    texts: [
      { kind: 'sea', name: 'Велике море', at: [18, 34] },
      { kind: 'realm', name: 'Ассирія', at: [41, 33.6] },
    ],
    routes: [
      {
        id: 'sent',
        tone: 'main',
        probable: true,
        label: 'Куди послано',
        points: [gathHepher, [36.306, 33.511], [39.033, 36.864], nineveh],
      },
      {
        id: 'fled',
        tone: 'alt',
        probable: true,
        label: 'Куди втік',
        points: [gathHepher, joppa, [28, 33.8], [19, 34.8], [11.8, 37.4], [4, 37.6], [-2, 36.2], [-5.6, 35.95], [-7.6, 36.5], tarshish],
      },
    ],
    notes: [
      'Таршіш — місце спірне. Тут показано Тартесс в Іспанії; інші дослідники називають Сардинію чи Карфаген.',
      'Обидва шляхи схематичні: текст не каже, якими дорогами йшов Йона.',
    ],
  },
  {
    id: 'jesus',
    title: 'Ізраїль часів Ісуса',
    description: 'Шлях із Юдеї в Галілею через Самарію (Івана 4:3–46).',
    sheet: 'israel',
    box: [34.4, 31.45, 36.3, 33.35],
    aspect: 4 / 5,
    realms: ['galilee', 'samaria', 'judea'],
    places: [
      { name: 'Єрусалим', at: [35.234, 31.777], side: 'left', main: true },
      { name: 'Віфлеєм', at: [35.208, 31.704], side: 'bottom' },
      { name: 'Єрихон', at: [35.445, 31.872], side: 'top' },
      { name: 'Сіхар', at: [35.289, 32.218], side: 'right' },
      { name: 'Назарет', at: [35.298, 32.702], side: 'right' },
      { name: 'Кана', at: [35.303, 32.822], side: 'left' },
      { name: 'Капернаум', at: [35.575, 32.881], side: 'top' },
    ],
    texts: [
      { kind: 'realm', name: 'Галілея', at: [35.06, 33.05] },
      { kind: 'realm', name: 'Самарія', at: [35.02, 32.28] },
      { kind: 'realm', name: 'Юдея', at: [34.91, 31.54] },
      { kind: 'sea', name: 'Велике море', at: [34.62, 32.62] },
      { kind: 'water', name: 'Галілейське море', at: [35.9, 32.76] },
      { kind: 'water', name: 'Йордан', at: [35.76, 32.25] },
      { kind: 'water', name: 'Солоне море', at: [35.82, 31.6] },
    ],
    routes: [
      {
        id: 'john-4',
        tone: 'main',
        probable: true,
        label: 'Юдея → Самарія → Галілея',
        points: [[35.234, 31.777], [35.25, 32.0], [35.289, 32.218], [35.3, 32.5], [35.303, 32.822]],
      },
    ],
    notes: [
      'Кана — ймовірне місце (Хорбат-Кана).',
      'Дорогу показано приблизно. Плями — області, а не точні межі.',
    ],
  },
];
