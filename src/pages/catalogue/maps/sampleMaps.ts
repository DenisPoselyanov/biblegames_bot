/**
 * Sample maps of the catalogue page (docs/BIBLE_MAPS.md stage 1). Jonah comes
 * from the gazetteer in data/maps/, like the lesson block; the Israel of Jesus
 * moves there with its period (stage 5). Points: OpenBible.info Geocoding
 * (CC BY 4.0), names: the Ogienko translation; route lines are schematic.
 */
import { buildScene, PERIODS, PLACES, placeText, ROUTES } from '../../../components/maps/gazetteer';
import type { LonLat } from '../../../lib/maps/projection';
import type { MapScene } from '../../../components/maps/MapView';

export interface SampleMap {
  id: string;
  title: string;
  description: string;
  scene: MapScene;
  notes: string[];
}

const realm = (id: string) => PERIODS.jesus.realms.find((r) => r.id === id)!.labelAt;

/** The points of a route of the gazetteer that has a single leg. */
const road = (id: string): LonLat[] =>
  ROUTES[id].legs[0].through.map((point) => (typeof point === 'string' ? PLACES[point].at! : point));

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
    notes: [placeText(PLACES.tarshish.doubt!, 'UBIO'), 'Обидва шляхи схематичні: текст не каже, якими дорогами йшов Йона.', PERIODS.assyria.note!],
  },
  {
    id: 'jesus',
    title: 'Ізраїль часів Ісуса',
    description: 'Шлях із Юдеї в Галілею через Самарію (Івана 4:3–46).',
    scene: {
    sheet: 'israel',
    box: [34.65, 31.52, 35.85, 33.06],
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
      { kind: 'realm', name: 'Галілея', at: realm('galilee') },
      { kind: 'realm', name: 'Самарія', at: realm('samaria') },
      { kind: 'realm', name: 'Юдея', at: realm('judea') },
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
            points: road('jesus-judea-galilee'),
          },
        ],
      },
    ],
    summary: 'Ізраїль часів Ісуса: шлях із Юдеї в Галілею через Самарію.',
    },
    notes: [
      'Кана — ймовірне місце (Хорбат-Кана).',
      'Дорогу показано приблизно: давнім шляхом по верхів’ях через Самарію.',
      'Області — приблизні, за описом Йосифа Флавія (I ст.); точних кордонів карта не показує.',
    ],
  },
];
