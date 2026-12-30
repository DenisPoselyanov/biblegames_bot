/** data/maps/ turned into what MapView draws, with names from the reader's translation. */
import periodsJson from '../../../data/maps/periods.json';
import placesJson from '../../../data/maps/places.json';
import routesJson from '../../../data/maps/routes.json';
import viewsJson from '../../../data/maps/views.json';
import type { MapPeriodEntry, MapPlaceEntry, MapRouteEntry, MapViewEntry } from '../../../contracts/schemas/maps';
import type { BollsTranslation } from '../../lib/bollsConstants';
import type { LonLat } from '../../lib/maps/projection';
import type { SheetId } from '../../lib/maps/sheets';
import type { MapScene, SceneRoute } from './MapView';

export const PLACES = placesJson as unknown as Record<string, MapPlaceEntry>;
export const ROUTES = routesJson as unknown as Record<string, MapRouteEntry>;
export const PERIODS = periodsJson as unknown as Record<string, MapPeriodEntry>;
export const VIEWS = viewsJson as unknown as Record<string, MapViewEntry>;

export function placeName(id: string, translation: BollsTranslation): string {
  const names = PLACES[id]?.names;
  return names ? (names[translation] ?? names.UBIO) : id;
}

/**
 * A gazetteer text with `{place-id}` written out as the reader's translation
 * calls the place. It is the dictionary form: word the sentence so that it fits.
 */
export function placeText(text: string, translation: BollsTranslation): string {
  return text.replace(/\{([a-z0-9-]+)\}/g, (_, id: string) => placeName(id, translation));
}

/**
 * The way from one place to another as a route of the period goes it, either
 * way round; null when no route passes through both.
 */
export function roadBetween(from: string, to: string, period: string): SceneRoute['legs'] | null {
  for (const route of Object.values(ROUTES)) {
    if (route.period !== period) continue;
    const steps = route.legs.flatMap((leg) =>
      leg.through.slice(1).map((end, i) => ({ start: leg.through[i], end, leg })),
    );
    for (const [first, last] of [[from, to], [to, from]]) {
      const a = steps.findIndex((s) => s.start === first);
      const b = steps.findIndex((s, i) => i >= a && s.end === last);
      if (a < 0 || b < 0) continue;
      const legs: SceneRoute['legs'] = [];
      let of: (typeof steps)[number]['leg'] | undefined;
      const at = (point: string | LonLat): LonLat => (typeof point === 'string' ? PLACES[point].at! : point);
      for (const { start, end, leg } of steps.slice(a, b + 1)) {
        if (leg !== of) legs.push({ mode: leg.mode, probable: leg.certainty !== 'certain', points: [at(start)] });
        of = leg;
        legs[legs.length - 1].points.push(at(end));
      }
      return first === from ? legs : legs.reverse().map((leg) => ({ ...leg, points: leg.points.reverse() }));
    }
  }
  return null;
}

export interface MapRequest {
  view: string;
  period: string;
  places: string[];
  /** Named only where there is room for a name and a finger of their own. */
  extras?: string[];
  routes: string[];
  /** The ways of the step being told; the others fade. Without it all are bright. */
  now?: string[];
  /** Gets the gold dot. */
  focus?: string;
  /** Rivers, realms and places that light up; places get the gold dot, the camera stays. */
  highlight?: string[];
}

function sceneRoute(id: string, translation: BollsTranslation): SceneRoute | null {
  const route = ROUTES[id];
  if (!route) return null;
  const legs = route.legs.map((leg) => ({
    mode: leg.mode,
    probable: leg.certainty !== 'certain',
    points: leg.through.flatMap((point): LonLat[] => {
      if (typeof point !== 'string') return [point];
      const at = PLACES[point]?.at;
      return at ? [at] : [];
    }),
  }));
  return { id, tone: route.role === 'told' ? 'main' : 'alt', label: placeText(route.label, translation), legs };
}

/** Null when the view or period is unknown; unknown places and routes are left out. */
export function buildScene(request: MapRequest, translation: BollsTranslation): MapScene | null {
  const view = VIEWS[request.view];
  const period = PERIODS[request.period];
  if (!view || !period) return null;
  const realms = period.realms.filter((realm) => realm.sheet === view.sheet && (view.realms?.includes(realm.id) ?? true));
  const extras = (request.extras ?? []).filter((id) => !request.places.includes(id));
  const places = [...request.places, ...extras].flatMap((id) => {
    const place = PLACES[id];
    if (!place?.at) return [];
    return [
      {
        id,
        name: placeName(id, translation),
        at: place.at,
        main: id === request.focus || (request.highlight?.includes(id) ?? false),
        disputed: place.certainty === 'disputed',
        extra: extras.includes(id),
      },
    ];
  });
  const routes = request.routes
    .flatMap((id) => sceneRoute(id, translation) ?? [])
    .map((route, i) => ({ ...route, double: i % 2 === 1, past: request.now !== undefined && !request.now.includes(route.id) }));
  return {
    sheet: view.sheet as SheetId,
    box: view.box,
    aspect: view.aspect,
    openAt: view.openAt,
    realms: realms.map((realm) => realm.id),
    places,
    texts: [
      ...view.texts.map((text) => ({ ...text, name: placeText(text.name, translation) })),
      ...realms.map((realm) => ({
        kind: 'realm' as const,
        name: placeText(realm.name, translation),
        at: realm.labelAt,
        lit: request.highlight?.includes(realm.id),
      })),
    ],
    routes,
    highlight: request.highlight,
    rivers: view.rivers,
    summary: `Карта. Місця: ${places.filter((p) => !p.extra).map((p) => p.name).join(', ')}.${routes.length ? ` Шляхи: ${routes.map((r) => r.label).join(', ')}.` : ''}`,
  };
}
