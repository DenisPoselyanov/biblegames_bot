/**
 * «Картограф»: a round is put together from what the owner has already read —
 * the maps of the lessons and the gazetteer (docs/BIBLE_MAPS.md §4.3). Nothing
 * is made up here: every hint, name and reference comes from `data/maps/`.
 */
import type { z } from 'zod';
import type { LessonBlock } from '../../../contracts/api/learning';
import type { mapPayload, mapTaskPayload } from '../../../contracts/schemas/lessonBlocks';
import { PLACES, ROUTES, VIEWS } from '../../components/maps/gazetteer';
import { frameFor, project, type LonLat } from '../../lib/maps/projection';
import { SHEETS, type SheetId } from '../../lib/maps/sheets';
import { ENTRIES } from '../catalogue/catalogue';

type MapPayload = z.infer<typeof mapPayload>;
type Task = z.infer<typeof mapTaskPayload>;
export type Scope = 'all' | 'old' | 'new';

const NEW_TESTAMENT = ['jesus', 'paul', 'early-church'];
/** Between the Testaments: only in «Усі». */
const NEITHER = ['intertestamental'];

const MAPS = ENTRIES.filter((e) => e.blockType === 'map').map((e) => e.payload as unknown as MapPayload);

/** Points nearer than this share of the map's width would share one tap. */
const APART = 0.14;
/** Nearer than this, in degrees, two names may be one place of two periods. */
const SAME_PLACE = 0.35;
/** The way is told as part of another story, so its text would not fit the task. */
const NOT_ASKED = ['letters-south', 'alexander-to-egypt', 'alexander-to-susa'];

/** Places known for something that happened there, not only for where they lie. */
export const EVENT_PLACES = [
  'nain', 'caesarea-philippi', 'bethel', 'dothan', 'penuel', 'nebo', 'adam', 'gibeon', 'shiloh', 'timnah', 'gaza',
  'jabesh-gilead', 'gilboa', 'beth-shan', 'adullam', 'kiriath-jearim', 'dan', 'zarephath', 'carmel',
  'jordan-elijah', 'shunem', 'dothan-kingdom', 'carchemish', 'chebar', 'tahpanhes', 'ecbatana', 'ono', 'antioch', 'paphos',
  'iconium', 'lystra', 'troas', 'philippi', 'athens', 'corinth', 'miletus', 'fair-havens', 'malta', 'lydda', 'joppa-acts',
  'patmos', 'pergamum', 'joppa', 'bethlehem',
];

/** Where a place falls on a view, in widths of the map. */
function spot(id: string, viewId: string): [x: number, y: number] | null {
  const at = PLACES[id]?.at as LonLat | undefined;
  const view = VIEWS[viewId];
  if (!at || !view) return null;
  const sheet = SHEETS[view.sheet as SheetId];
  const frame = frameFor(sheet, view.box, view.aspect);
  const [x, y] = project(sheet, at);
  const u = (x - frame.x) / frame.width;
  const v = (y - frame.y) / frame.width;
  const edge = 0.05;
  return u > edge && u < 1 - edge && v > edge && v < frame.height / frame.width - edge ? [u, v] : null;
}

/** Can every one of them be tapped on its own? */
export function tappable(ids: string[], view: string): boolean {
  const spots = ids.map((id) => spot(id, view));
  return spots.every((a, i) => a && spots.slice(0, i).every((b) => b && Math.hypot(a[0] - b[0], a[1] - b[1]) >= APART));
}

function mix<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Two references are enough to open the Bible at; the place card has them all. */
const read = (verses: string[]) => `Читай: ${verses.slice(0, 2).join('; ')}.`;
const stopsOf = (route: string) =>
  (ROUTES[route]?.legs.flatMap((leg) => leg.through) ?? [])
    .filter((p): p is string => typeof p === 'string')
    .filter((p, i, all) => p !== all[i - 1]);
const routesOf = (map: MapPayload) => [...(map.routes ?? []), ...(map.steps?.flatMap((s) => s.routes) ?? [])];
const placesOf = (map: MapPayload) => [...new Set([...map.places, ...routesOf(map).flatMap(stopsOf)])];
const isNew = (map: MapPayload) => NEW_TESTAMENT.includes(map.period);
const known = (id: string) => PLACES[id]?.certainty === 'certain' || PLACES[id]?.certainty === 'probable';

function findTask(map: MapPayload, used: Set<string>, random: () => number): Task | null {
  const cities = mix(placesOf(map), random).filter(
    (id) => PLACES[id]?.kind === 'city' && known(id),
  );
  const target = cities.find((id) => !used.has(id) && tappable([id], map.view));
  if (!target) return null;
  const chosen = [target];
  for (const id of cities) if (chosen.length < 4 && !chosen.includes(id) && tappable([...chosen, id], map.view)) chosen.push(id);
  if (chosen.length < 3) return null;
  const { about, verses } = PLACES[target];
  return { kind: 'find', view: map.view, period: map.period, target, decoys: chosen.slice(1), explanation: `{${target}}. ${about} ${read(verses)}` };
}

function routeTask(map: MapPayload, used: Set<string>, random: () => number): Task | null {
  for (const step of mix(map.steps ?? [], random)) {
    const [id] = step.routes;
    const stops = step.routes.length === 1 ? stopsOf(id) : [];
    if (used.has(id) || NOT_ASKED.includes(id) || stops.length < 3 || stops.length > 6) continue;
    if (new Set(stops).size !== stops.length || !tappable(stops, map.view)) continue;
    const route = ROUTES[id];
    const guessed = route.legs.some((leg) => leg.certainty !== 'certain');
    return {
      kind: 'route',
      view: map.view,
      period: map.period,
      prompt: `${step.text} Початок — {${stops[0]}}, кінець — {${stops[stops.length - 1]}}. Торкайся місць по порядку.`,
      stops,
      explanation: `${guessed ? 'Дорогу показано приблизно. ' : ''}${read(route.verses)}`,
    };
  }
  return null;
}

function eventTask(map: MapPayload, used: Set<string>, random: () => number): Task | null {
  const place = mix(placesOf(map), random).find((id) => EVENT_PLACES.includes(id) && !used.has(id) && tappable([id], map.view));
  if (!place) return null;
  const at = PLACES[place].at!;
  // Paul among the answers of an Elijah map would give it away.
  const era = new Set(MAPS.filter((m) => isNew(m) === isNew(map) && !NEITHER.includes(m.period)).flatMap(placesOf));
  const others = mix(EVENT_PLACES, random)
    .filter((id) => {
      if (!era.has(id)) return false;
      const other = PLACES[id].at!;
      return Math.hypot(other[0] - at[0], other[1] - at[1]) > SAME_PLACE;
    })
    .slice(0, 2);
  const options = mix([place, ...others], random).map((id) => PLACES[id].about);
  return {
    kind: 'event',
    view: map.view,
    period: map.period,
    place,
    prompt: 'Чим відоме позначене місце?',
    options,
    correctIndex: options.indexOf(PLACES[place].about),
    explanation: `{${place}}. ${PLACES[place].about} ${read(PLACES[place].verses)}`,
  };
}

const ORDER = ['find', 'event', 'route', 'find', 'event', 'find', 'route', 'event'] as const;
const MAKE = { find: findTask, route: routeTask, event: eventTask };

/** Eight tasks; no place is asked twice, and a map comes back only when the others have run out. */
export function makeRound(scope: Scope, seed: string, random: () => number = Math.random): LessonBlock[] {
  const pool = MAPS.filter(
    (map) => scope === 'all' || (!NEITHER.includes(map.period) && isNew(map) === (scope === 'new')),
  );
  const used = new Set<string>();
  const seen = new Set<string>();
  const blocks: LessonBlock[] = [];
  for (const kind of ORDER) {
    const maps = mix(pool, random);
    for (const map of [...maps.filter((m) => !seen.has(m.view)), ...maps.filter((m) => seen.has(m.view))]) {
      const task = MAKE[kind](map, used, random);
      if (!task) continue;
      seen.add(map.view);
      if (task.kind === 'find') used.add(task.target);
      else if (task.kind === 'event') used.add(task.place);
      else map.steps?.filter((s) => s.routes.length === 1 && stopsOf(s.routes[0]).join() === task.stops.join()).forEach((s) => used.add(s.routes[0]));
      blocks.push({
        id: `cartographer-${seed}-${blocks.length}`,
        position: blocks.length,
        blockType: 'map_task',
        schemaVersion: 1,
        payload: task,
      });
      break;
    }
  }
  return blocks;
}
