/**
 * Sample maps of the catalogue page (docs/BIBLE_MAPS.md stage 1). Jonah comes
 * from the gazetteer in data/maps/, like the lesson block; the Israel of Jesus
 * moves there with its period (stage 5). Points: OpenBible.info Geocoding
 * (CC BY 4.0), names: the Ogienko translation; route lines are schematic.
 */
import { buildScene, PERIODS, PLACES } from '../../../components/maps/gazetteer';
import type { MapScene } from '../../../components/maps/MapView';

export interface SampleMap {
  id: string;
  title: string;
  description: string;
  scene: MapScene;
  notes: string[];
}

const jonah = buildScene(
  {
    view: 'jonah-flight',
    period: 'assyria',
    places: ['joppa', 'nineveh', 'tarshish'],
    routes: ['jonah-call', 'jonah-flight'],
    focus: 'nineveh',
  },
  'UBIO',
)!;

export const SAMPLE_MAPS: SampleMap[] = [
  {
    id: 'jonah',
    title: 'Куди тікав Йона',
    description: 'Господь посилає його в Ніневію, а він пливе в інший бік (Йони 1:1–3).',
    scene: jonah,
    notes: [PLACES.tarshish.doubt!, 'Обидва шляхи схематичні: текст не каже, якими дорогами йшов Йона.', PERIODS.assyria.note!],
  },
  {
    id: 'jesus',
    title: 'Ізраїль часів Ісуса',
    description: 'Шлях із Юдеї в Галілею через Самарію (Івана 4:3–46).',
    scene: {
    sheet: 'israel',
    box: [34.4, 31.45, 36.3, 33.35],
    aspect: 4 / 5,
    realms: ['galilee', 'samaria', 'judea'],
    places: [
      { id: 'Єрусалим', name: 'Єрусалим', at: [35.234, 31.777], side: 'left', main: true },
      { id: 'Віфлеєм', name: 'Віфлеєм', at: [35.208, 31.704], side: 'bottom' },
      { id: 'Єрихон', name: 'Єрихон', at: [35.445, 31.872], side: 'top' },
      { id: 'Сіхар', name: 'Сіхар', at: [35.289, 32.218], side: 'right' },
      { id: 'Назарет', name: 'Назарет', at: [35.298, 32.702], side: 'right' },
      { id: 'Кана', name: 'Кана', at: [35.303, 32.822], side: 'left' },
      { id: 'Капернаум', name: 'Капернаум', at: [35.575, 32.881], side: 'top' },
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
        label: 'Юдея → Самарія → Галілея',
        legs: [
          {
            mode: 'land',
            probable: true,
            points: [[35.234, 31.777], [35.25, 32.0], [35.289, 32.218], [35.3, 32.5], [35.303, 32.822]],
          },
        ],
      },
    ],
    summary: 'Ізраїль часів Ісуса: шлях із Юдеї в Галілею через Самарію.',
    },
    notes: [
      'Кана — ймовірне місце (Хорбат-Кана).',
      'Дорогу показано приблизно. Плями — області, а не точні межі.',
    ],
  },
];
