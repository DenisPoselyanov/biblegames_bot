/** «Атлас»: the maps of the lessons, put in order by period (docs/BIBLE_MAPS.md §5). */
import type { z } from 'zod';
import type { mapPayload } from '../../../contracts/schemas/lessonBlocks';
import { PERIODS, PLACES } from '../../components/maps/gazetteer';
import { ENTRIES } from '../catalogue/catalogue';

export interface AtlasMap {
  title: string;
  about: string;
  payload: z.infer<typeof mapPayload>;
}

/** «Персія: Естер» stands under «Персія й повернення» already. */
const short = (name: string) => {
  const rest = name.slice(name.indexOf(':') + 1).trim();
  return rest[0].toLocaleUpperCase('uk') + rest.slice(1);
};

const MAPS: AtlasMap[] = ENTRIES.filter((e) => e.blockType === 'map').map((e) => ({
  // The gallery calls its first map after the component, not after the story.
  title: e.key === 'map' ? 'Утеча Йони' : short(e.name),
  about: e.key === 'map' ? 'Ніневія на сході, корабель на захід' : e.about,
  payload: e.payload as unknown as AtlasMap['payload'],
}));

export const ATLAS = Object.entries(PERIODS)
  .sort(([, a], [, b]) => a.order - b.order)
  .map(([id, period]) => ({ id, ...period, maps: MAPS.filter((m) => m.payload.period === id) }));

/** Apostrophes and case differ between keyboards and translations. */
const plain = (text: string) => text.toLocaleLowerCase('uk').replace(/['’ʼ`]/g, '');

/** Places by their name in any of the three translations; those that begin with the query come first. */
export function findPlaces(query: string): string[] {
  const needle = plain(query.trim());
  if (needle.length < 2) return [];
  const rank = (id: string) => (Object.values(PLACES[id].names).some((name) => plain(name).startsWith(needle)) ? 0 : 1);
  return Object.keys(PLACES)
    .filter((id) => Object.values(PLACES[id].names).some((name) => plain(name).includes(needle)))
    .sort((a, b) => rank(a) - rank(b));
}
