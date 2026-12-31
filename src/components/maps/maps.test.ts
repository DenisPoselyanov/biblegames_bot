import { describe, expect, it } from 'vitest';
import gallery from '../../../data/lessons/components-gallery.json';
import {
  mapPayload,
  mapPeriodsSchema,
  mapPlacesSchema,
  mapRoutesSchema,
  mapViewsSchema,
} from '../../../contracts';
import { frameFor, project, sheetHeight } from '../../lib/maps/projection';
import { SHEETS, type SheetId } from '../../lib/maps/sheets';
import { buildScene, PERIODS, PLACES, ROUTES, VIEWS, placeText, roadBetween } from './gazetteer';
import { samplePath } from '../../lib/maps/route';
import { mapTaskPayload } from '../../../contracts/schemas/lessonBlocks';
import aegean from '../../assets/maps/vector-aegean.json';
import exodus from '../../assets/maps/vector-exodus.json';
import galilee from '../../assets/maps/vector-galilee.json';
import israel from '../../assets/maps/vector-israel.json';
import nearEast from '../../assets/maps/vector-near-east.json';
import world from '../../assets/maps/vector-world.json';
import { SAMPLE_MAPS } from '../../pages/catalogue/maps/sampleMaps';
import { crosses, crossesLine, dotRadius, layoutLabels, overlaps } from './labelLayout';
import { focusFrame, frameTransform, clampFrame, containFrame, panFrame, zoomFrame, openFrame, carried, glide, throwSpeed, underFinger, type Sample } from './mapCamera';

const mapBlocks = gallery.lessons
  .flatMap((l) => l.blocks)
  .filter((b) => b.blockType === 'map')
  .map((b) => mapPayload.parse(b.payload));

describe('gazetteer (data/maps)', () => {
  it('matches the schemas', () => {
    expect(() => mapPlacesSchema.parse(PLACES)).not.toThrow();
    expect(() => mapRoutesSchema.parse(ROUTES)).not.toThrow();
    expect(() => mapPeriodsSchema.parse(PERIODS)).not.toThrow();
    expect(() => mapViewsSchema.parse(VIEWS)).not.toThrow();
  });

  it('routes point at existing periods and places with coordinates', () => {
    for (const [id, route] of Object.entries(ROUTES)) {
      expect(PERIODS, id).toHaveProperty(route.period);
      for (const point of route.legs.flatMap((l) => l.through)) {
        if (typeof point === 'string') expect(PLACES[point]?.at, `${id}: ${point}`).toBeDefined();
      }
    }
  });

  it('views and realms fit their sheets', () => {
    const boxed = [...Object.values(VIEWS).map((v) => ({ sheet: v.sheet, points: [[v.box[0], v.box[1]], [v.box[2], v.box[3]]] }))];
    const realms = Object.values(PERIODS).flatMap((p) => p.realms.map((r) => ({ sheet: r.sheet, points: r.area })));
    for (const { sheet, points } of [...boxed, ...realms]) {
      const s = SHEETS[sheet as SheetId];
      expect(s, sheet).toBeDefined();
      for (const [lon, lat] of points) {
        expect(lon >= s.west && lon <= s.east && lat >= s.south && lat <= s.north, `${sheet} ${lon},${lat}`).toBe(true);
      }
    }
  });
});

describe('lands shared by periods', () => {
  it('are the same land wherever the id repeats: one id has one picture', () => {
    const seen = new Map<string, unknown>();
    for (const realm of Object.values(PERIODS).flatMap((p) => p.realms)) {
      if (seen.has(realm.id)) expect(realm, realm.id).toEqual(seen.get(realm.id));
      seen.set(realm.id, realm);
    }
  });
});

describe('map blocks of the gallery', () => {
  it('has at least one', () => expect(mapBlocks.length).toBeGreaterThan(0));

  it('highlights only rivers of the sheet, realms of the period and places of the block', () => {
    const vectors: Record<string, { named: Record<string, string> }> = { aegean, exodus, galilee, israel, 'near-east': nearEast, world };
    for (const block of mapBlocks) {
      const { sheet } = VIEWS[block.view];
      const shown = VIEWS[block.view].realms;
      const realms = PERIODS[block.period].realms.filter((r) => r.sheet === sheet && (shown?.includes(r.id) ?? true)).map((r) => r.id);
      for (const id of (block.steps ?? []).flatMap((s) => s.highlight ?? [])) {
        expect([...realms, ...Object.keys(vectors[sheet].named), ...block.places], `${block.view}: ${id}`).toContain(id);
      }
    }
  });

  it('draws only rivers that the sheet of the view has', () => {
    const vectors: Record<string, { named: Record<string, string> }> = { aegean, exodus, galilee, israel, 'near-east': nearEast, world };
    for (const view of Object.values(VIEWS)) {
      for (const id of view.rivers ?? []) expect(vectors[view.sheet].named).toHaveProperty(id);
    }
  });

  // The inner width of a lesson block at 320, 360 and 390 px screens, and a wide one.
  it.each([264, 304, 334, 560])('keeps every place inside the frame and named without overlaps at %i px', (width) => {
    for (const block of mapBlocks) {
      const scene = buildScene({ ...block, routes: [] }, 'UBIO')!;
      const sheet = SHEETS[scene.sheet];
      const base = frameFor(sheet, scene.box, scene.aspect);
      const height = width / scene.aspect;
      for (const focus of [undefined, ...(block.steps ?? []).map((s) => s.focus)]) {
        const frame = focus ? focusFrame(base, project(sheet, PLACES[focus].at!)) : base;
        const screen = (at: readonly [number, number]) => {
          const [x, y] = project(sheet, at);
          return { x: ((x - frame.x) / frame.width) * width, y: ((y - frame.y) / frame.height) * height };
        };
        const places = scene.places.map((p) => ({ ...screen(p.at), text: p.name, main: p.id === focus }));
        const layout = layoutLabels(width, height, places, scene.texts.map((t) => ({ ...screen(t.at), text: t.name, kind: t.kind })));
        places.forEach((p, i) => {
          const visible = p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height;
          if (!focus || scene.places[i].id === focus) expect(visible, `${scene.places[i].id} in frame`).toBe(true);
          if (visible) expect(layout.places[i], `${scene.places[i].id} label, focus ${focus}`).not.toBeNull();
        });
        layout.boxes.forEach((a, i) => layout.boxes.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
      }
    }
  });
});

describe('the place in focus', () => {
  it.each([264, 304, 334, 560])('keeps its name even where the routes leave no free side, at %i px', (width) => {
    for (const block of mapBlocks) {
      const shown: string[] = [];
      for (const step of block.steps ?? []) {
        shown.push(...step.routes);
        if (!step.focus) continue;
        const scene = buildScene({ ...block, routes: [...new Set(shown)], focus: step.focus }, 'HOM')!;
        const sheet = SHEETS[scene.sheet];
        const frame = focusFrame(frameFor(sheet, scene.box, scene.aspect), project(sheet, PLACES[step.focus].at!));
        const height = width / scene.aspect;
        const screen = ([x, y]: readonly [number, number]): [number, number] => [
          ((x - frame.x) / frame.width) * width,
          ((y - frame.y) / frame.height) * height,
        ];
        const places = scene.places.map((p) => {
          const [x, y] = screen(project(sheet, p.at));
          return { x, y, text: p.name, main: p.main };
        });
        const lines = scene.routes.flatMap((r) => r.legs.map((leg) => samplePath(leg.points.map((p) => project(sheet, p))).map(screen)));
        const layout = layoutLabels(width, height, places, [], lines);
        const at = scene.places.findIndex((p) => p.id === step.focus);
        expect(layout.places[at], `${block.view}: ${step.focus}`).not.toBeNull();
      }
    }
  });
});

describe('sample maps', () => {
  it.each([264, 304, 334])('name everything without touching routes, points or each other at %i px', (width) => {
    for (const { id, scene } of SAMPLE_MAPS) {
      const sheet = SHEETS[scene.sheet];
      const frame = frameFor(sheet, scene.box, scene.aspect);
      const height = width / scene.aspect;
      const screen = ([x, y]: readonly [number, number]): [number, number] => [
        ((x - frame.x) / frame.width) * width,
        ((y - frame.y) / frame.height) * height,
      ];
      const at = (lonlat: readonly [number, number]) => {
        const [x, y] = screen(project(sheet, lonlat));
        return { x, y };
      };
      const places = scene.places.map((p) => ({ ...at(p.at), text: p.disputed ? `${p.name} ?` : p.name, main: p.main, side: p.side }));
      const lines = scene.routes.flatMap((r) => r.legs.map((leg) => samplePath(leg.points.map((p) => project(sheet, p))).map(screen)));
      const layout = layoutLabels(width, height, places, scene.texts.map((t) => ({ ...at(t.at), text: t.name, kind: t.kind })), lines);
      layout.places.forEach((side, i) => expect(side, `${id}: ${places[i].text}`).not.toBeNull());
      layout.texts.forEach((spot, i) => expect(spot, `${id}: ${scene.texts[i].name}`).not.toBeNull());
      // A land's name stays on its land.
      scene.texts.forEach((text, i) => {
        const realm = id === 'jesus' && text.kind === 'realm' && PERIODS.jesus.realms.find((r) => r.labelAt === text.at);
        if (!realm) return;
        const spot = layout.texts[i]!;
        const ring = realm.area.map((p) => screen(project(sheet, p)));
        // Its middle and most of its width: about 3.5 px for each letter.
        for (const x of [-1, 0, 1].map((k) => spot.x + k * text.name.length * 3.5)) {
          const east = ring.filter(([ax, ay], j) => {
            const [bx, by] = ring.at(j - 1)!;
            return ay > spot.y !== by > spot.y && x < ((bx - ax) * (spot.y - ay)) / (by - ay) + ax;
          });
          expect(east.length % 2, `${text.name} off its area at ${width}`).toBe(1);
        }
      });
      layout.boxes.forEach((box, i) => {
        for (const line of lines) expect(crossesLine(box, line), `${id}: box ${i} on a route`).toBe(false);
        layout.boxes.slice(i + 1).forEach((other) => expect(overlaps(box, other)).toBe(false));
      });
    }
  });
});

// toPath in the build script: "M x y" and then relative steps of one "l".
const ringsOf = (path: string) =>
  path
    .split('M')
    .filter(Boolean)
    .map((part) => {
      const n = part.match(/-?(\d*\.)?\d+/g)!.map(Number);
      const ring: [number, number][] = [[n[0], n[1]]];
      for (let i = 2; i + 1 < n.length; i += 2) {
        const [x, y] = ring[ring.length - 1];
        ring.push([x + n[i], y + n[i + 1]]);
      }
      return ring;
    });

/** Even-odd, as the map fills its paths: an island in a lake is dry. */
const within = (rings: [number, number][][], [x, y]: readonly [number, number]) =>
  rings.filter((ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  }).length % 2 === 1;

/** The point itself and a ring around it. */
const around = (clearance: number) => [
  [0, 0],
  ...Array.from({ length: 16 }, (_, i) => [clearance * Math.cos((i * Math.PI) / 8), clearance * Math.sin((i * Math.PI) / 8)]),
];

// Rivers are lines, not areas: fording one is allowed.
describe('land legs', () => {
  const sheets = [
    // The last number is how far into the water a drawn shore may be trusted, in degrees.
    { id: 'galilee', vector: galilee, shore: 0.004 },
    { id: 'israel', vector: israel, shore: 0.008 },
    { id: 'exodus', vector: exodus, shore: 0.02 },
    { id: 'near-east', vector: nearEast, shore: 0.04 },
    { id: 'aegean', vector: aegean, shore: 0.04 },
  ] as const;

  it.each(sheets)('walk round the lakes and the seas of the $id sheet', ({ id, vector, shore }) => {
    const sheet = SHEETS[id];
    const land = ringsOf(vector.land);
    const lakes = ringsOf(vector.lakes);
    const degree = sheet.width / (sheet.east - sheet.west);
    const wet: string[] = [];
    for (const [name, route] of Object.entries(ROUTES)) {
      for (const leg of route.legs.filter((l) => l.mode === 'land')) {
        const points = leg.through.map((p) => (typeof p === 'string' ? PLACES[p].at! : p));
        if (points.some(([lon, lat]) => lon < sheet.west || lon > sheet.east || lat < sheet.south || lat > sheet.north)) continue;
        for (const [x, y] of samplePath(points.map((p) => project(sheet, p)), 80)) {
          // Water all round: deeper in than the shore can be off by.
          const deep = around(shore * degree).every(([dx, dy]) => {
            const at = [x + dx, y + dy] as const;
            return within(lakes, at) || !within(land, at);
          });
          if (deep) wet.push(`${name} at ${(x / degree + sheet.west).toFixed(3)}° E, y ${y.toFixed(0)}`);
        }
      }
    }
    expect([...new Set(wet.map((w) => w.split(' ')[0]))], wet.filter((_, i) => i % 10 === 0).join('\n')).toEqual([]);
  });
});

describe('sea legs', () => {
  const pointsOf = (leg: (typeof ROUTES)[string]['legs'][number]) => leg.through.map((p) => (typeof p === 'string' ? PLACES[p].at! : p));
  const legs = Object.entries(ROUTES).flatMap(([id, route]) =>
    route.legs.filter((l) => l.mode === 'sea').map((leg) => ({ id, points: pointsOf(leg) })),
  );
  const { west, south, east, north } = SHEETS.aegean;
  const inAegean = (points: readonly (readonly [number, number])[]) =>
    points.every(([lon, lat]) => lon > west && lon < east && lat > south && lat < north);

  /** Fails where a leg comes nearer to the shore than `clearance` degrees, given the distance to its nearer end. */
  const sail = (id: 'world' | 'aegean', land: string, points: [number, number][], name: string, clearance: (toPort: number, lon: number) => number | null) => {
    const sheet = SHEETS[id];
    const rings = ringsOf(land);
    const degree = sheet.width / (sheet.east - sheet.west);
    const ends = [points[0], points.at(-1)!].map((p) => project(sheet, p));
    const hits: string[] = [];
    for (const [x, y] of samplePath(points.map((p) => project(sheet, p)), 80)) {
      const lon = x / degree + sheet.west;
      const gap = clearance(Math.min(...ends.map(([ex, ey]) => Math.hypot(ex - x, ey - y))) / degree, lon);
      if (gap === null) continue;
      if (around(gap * degree).some(([dx, dy]) => within(rings, [x + dx, y + dy]))) hits.push(`${name} at ${lon.toFixed(2)}° E, y ${y.toFixed(0)}`);
    }
    return hits;
  };

  it('stay at sea, and away from the shore outside ports and the Strait of Gibraltar', () => {
    const hits = legs
      .filter(({ points }) => !inAegean(points))
      .flatMap(({ id, points }) =>
        sail('world', world.land, points, id, (toPort, lon) => {
          if (toPort < 0.7) return null;
          return (lon > -6.8 && lon < -4.5) || toPort < 1.5 ? 0 : 0.4;
        }),
      );
    expect(hits).toEqual([]);
  });

  // Paul sails between islands that lie closer than 0.4° to each other, and calls at ports
  // on the way. The finer sheet knows these shores, so there the ships only have to stay on the water.
  it('pass between the islands of the Aegean sheet', () => {
    const hits = legs
      .filter(({ points }) => inAegean(points))
      .flatMap(({ id, points }) => sail('aegean', aegean.land, points, id, (toPort) => (toPort < 0.15 ? null : 0)));
    expect(hits.filter((_, i) => i % 5 === 0)).toEqual([]);
  });
});

// The one exception to «land legs keep out of the water»: Israel walks through the sea (Exodus 14).
// It is a mode of its own, held to one short stretch from shore to shore, so the rule above stays whole.
describe('the crossing of the sea', () => {
  it('is one short leg of one route, from shore to shore across water', () => {
    const crossings = Object.entries(ROUTES).flatMap(([id, route]) => route.legs.filter((l) => l.mode === 'crossing').map((leg) => ({ id, leg })));
    expect(crossings.map((c) => c.id)).toEqual(['exodus-across']);
    const sheet = SHEETS.exodus;
    const land = ringsOf(exodus.land);
    const [from, to] = crossings[0].leg.through.map((p) => (typeof p === 'string' ? PLACES[p].at! : p));
    expect(crossings[0].leg.through).toHaveLength(2);
    expect(Math.hypot(to[0] - from[0], to[1] - from[1])).toBeLessThan(0.45);
    expect(within(land, project(sheet, from))).toBe(true);
    expect(within(land, project(sheet, to))).toBe(true);
    expect(within(land, project(sheet, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]))).toBe(false);
  });
});

describe('a tap among close places', () => {
  const spots: Array<[string, [number, number]]> = [['marah', [100, 100]], ['elim', [101, 112]], ['sinai', [180, 160]]];

  it('offers every place under the finger, the nearest first', () => {
    expect(underFinger([101, 111], spots)).toEqual(['elim', 'marah']);
  });

  it('means one place when no other is close', () => {
    expect(underFinger([182, 158], spots)).toEqual(['sinai']);
    expect(underFinger([240, 160], spots)).toEqual([]);
  });
});

describe('free camera', () => {
  const sheet = { width: 1000, height: 600 };
  const limits = { min: 100, max: 800 };

  it('shows the whole lesson frame on a screen of another shape', () => {
    expect(containFrame({ x: 100, y: 100, width: 400, height: 200 }, 0.5)).toEqual({ x: 100, y: -200, width: 400, height: 800 });
  });

  it('stays on the sheet and centres what is longer than it', () => {
    expect(clampFrame({ x: -50, y: 500, width: 400, height: 200 }, sheet)).toEqual({ x: 0, y: 400, width: 400, height: 200 });
    expect(clampFrame({ x: 100, y: 100, width: 400, height: 800 }, sheet)).toEqual({ x: 100, y: -100, width: 400, height: 800 });
  });

  it('keeps the point under the fingers while zooming, within the limits', () => {
    const frame = { x: 100, y: 100, width: 400, height: 200 };
    const closer = zoomFrame(frame, 2, [0.25, 0.5], limits);
    expect(closer).toEqual({ x: 150, y: 150, width: 200, height: 100 });
    expect(closer.x + 0.25 * closer.width).toBe(frame.x + 0.25 * frame.width);
    expect(zoomFrame(frame, 100, [0, 0], limits).width).toBe(100);
    expect(zoomFrame(frame, 0.01, [0, 0], limits).width).toBe(800);
  });

  it('moves with the finger', () => {
    expect(panFrame({ x: 100, y: 100, width: 400, height: 200 }, 0.5, -0.5)).toEqual({ x: -100, y: 200, width: 400, height: 200 });
  });
});

describe('place names in gazetteer texts', () => {
  const translations = ['UBIO', 'HOM', 'UTT'] as const;
  // `modern` is left out: it is what the place is called today, not in a translation.
  const written = [
    ...Object.values(PLACES).flatMap((p) => [p.about, p.doubt]),
    ...Object.values(PERIODS).flatMap((p) => [p.title, p.note, ...p.realms.map((r) => r.name)]),
    ...Object.values(ROUTES).map((r) => r.label),
    ...Object.values(VIEWS).flatMap((v) => v.texts.map((t) => t.name)),
    ...mapBlocks.flatMap((b) => [b.caption, ...(b.steps ?? []).map((s) => s.text)]),
  ].filter((t): t is string => t !== undefined);

  it('never spells out a name that the translations spell differently', () => {
    const differing = Object.values(PLACES)
      .map((p) => translations.map((t) => p.names[t] ?? p.names.UBIO))
      .filter((names) => new Set(names).size > 1)
      .flat();
    for (const text of written) {
      // Without its last letter, so that the other cases of the word are caught too.
      for (const name of differing) {
        // A short name is matched as a whole word: «Ор» is not in «Оронт», nor «Мара» in «Марія».
        if (name.length <= 4) expect(text, `${name} in «${text}»`).not.toMatch(new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, 'u'));
        else expect(text, `${name} in «${text}»`).not.toContain(name.slice(0, -1));
      }
    }
  });

  it('calls no place in a route name in its own words where translations differ, in any case', () => {
    // Word by word: «До Кесарії Пилипової» spells the name out though the whole of it is not there.
    const words = Object.values(PLACES)
      .map((p) => new Set(Object.values(p.names)))
      .filter((names) => names.size > 1)
      .flatMap((names) => [...names].flatMap((name) => name.replace(/ \(.*\)/, '').split(' ')))
      .filter((word) => word.length >= 5);
    for (const [id, route] of Object.entries(ROUTES)) {
      // At least four letters stay: «Дер» of «Дерба» would also catch «Дерево».
      for (const word of words) expect(route.label, `${id}: ${word}`).not.toContain(word.slice(0, Math.max(4, word.length - 2)));
    }
  });

  it('writes every placeholder out in each translation', () => {
    for (const text of written) {
      for (const [, id] of text.matchAll(/\{([^}]*)\}/g)) expect(PLACES, id).toHaveProperty(id);
      for (const t of translations) expect(placeText(text, t)).not.toMatch(/[{}]/);
    }
    expect(placeText('Де був {tarshish}?', 'UTT')).toBe('Де був Тарсіс?');
  });
});

describe('the full screen of the Jonah view', () => {
  const view = VIEWS['jonah-flight'];
  const sheet = SHEETS[view.sheet as 'world'];
  const bounds = { width: sheet.width, height: sheetHeight(sheet) };

  it.each([0.45, 0.55, 0.65])('opens filled by the eastern part and can show the whole way, aspect %f', (aspect) => {
    const contained = containFrame(frameFor(sheet, view.box, view.aspect), aspect);
    const open = openFrame(contained, project(sheet, view.openAt!), bounds);
    const inside = (frame: typeof open, id: string) => {
      const [x, y] = project(sheet, PLACES[id].at!);
      const [fx, fy] = [(x - frame.x) / frame.width, (y - frame.y) / frame.height];
      return fx > 0.08 && fx < 0.92 && fy > 0 && fy < 1;
    };
    expect(open.height).toBeCloseTo(bounds.height);
    expect(inside(open, 'joppa')).toBe(true);
    expect(inside(open, 'nineveh')).toBe(true);
    const whole = clampFrame(contained, bounds);
    for (const id of ['tarshish', 'joppa', 'nineveh']) {
      const [x] = project(sheet, PLACES[id].at!);
      expect(x > whole.x && x < whole.x + whole.width, id).toBe(true);
    }
  });
});

describe('moving without redrawing', () => {
  const drawn = { x: 100, y: 200, width: 400, height: 800 };

  it('keeps a label over its point of the sheet', () => {
    const to = { x: 140, y: 100, width: 200, height: 400 };
    const [u, v] = carried([0.5, 0.25], drawn, to);
    expect(to.x + u * to.width).toBeCloseTo(drawn.x + 0.5 * drawn.width);
    expect(to.y + v * to.height).toBeCloseTo(drawn.y + 0.25 * drawn.height);
    expect(carried([0.3, 0.7], drawn, drawn)).toEqual([0.3, 0.7]);
  });

  it('throws only a map that was still moving', () => {
    const swipe: Sample[] = [[0, 0, 0], [16, 16, -8], [32, 32, -16]];
    expect(throwSpeed(swipe, 40)).toEqual([1, -0.5]);
    expect(throwSpeed(swipe, 400)).toEqual([0, 0]);
    expect(throwSpeed([[0, 0, 0]], 5)).toEqual([0, 0]);
    expect(Math.hypot(...throwSpeed([[0, 0, 0], [1, 500, 0]], 2))).toBeCloseTo(3);
  });

  it('glides the same distance whatever the frame rate and comes to rest', () => {
    const run = (dt: number) => {
      let speed: ReturnType<typeof glide>['speed'] = [1, 0];
      let distance = 0;
      for (let t = 0; t < 3000 && speed[0]; t += dt) {
        const next = glide(speed, dt);
        distance += next.move[0];
        speed = next.speed;
      }
      expect(speed).toEqual([0, 0]);
      return distance;
    };
    expect(Math.abs(run(16) - run(50))).toBeLessThan(10);
    expect(run(16)).toBeGreaterThan(200);
    expect(run(16)).toBeLessThan(270);
  });
});

describe('extra places', () => {
  const near = [
    { x: 100, y: 100, text: 'Йоппія' },
    { x: 120, y: 90, text: 'Ґетховер', extra: true },
  ];

  it('are left out while their touch target would overlap another', () => {
    const layout = layoutLabels(320, 200, near, []);
    expect(layout.shown).toEqual([true, false]);
    expect(layout.places[1]).toBeNull();
  });

  it('come with a name once there is room', () => {
    const layout = layoutLabels(320, 200, [near[0], { ...near[1], x: 160, y: 60 }], []);
    expect(layout.shown).toEqual([true, true]);
    expect(layout.places[1]).not.toBeNull();
  });
});

describe('labelLayout', () => {
  it('knows when a segment passes through a box', () => {
    const box = { left: 0, top: 0, right: 10, bottom: 10 };
    expect(crosses(box, [-5, 5], [15, 5])).toBe(true);
    expect(crosses(box, [-5, -5], [15, -1])).toBe(false);
  });

  it('moves a label to a free side, and drops it when there is none', () => {
    const near = [{ x: 100, y: 50, text: 'Назарет' }, { x: 130, y: 50, text: 'Кана' }];
    const { places } = layoutLabels(200, 100, near, []);
    expect(places[0]).not.toBe('right');
    expect(places.every(Boolean)).toBe(true);
    expect(layoutLabels(20, 20, [{ x: 10, y: 10, text: 'Ніневія' }], []).places).toEqual([null]);
  });
});

describe('mapCamera', () => {
  const base = { x: 100, y: 100, width: 300, height: 200 };
  it('zooms toward the point without leaving the base frame', () => {
    expect(focusFrame(base, [250, 200], 2)).toEqual({ x: 175, y: 150, width: 150, height: 100 });
    expect(focusFrame(base, [1000, 0], 2)).toEqual({ x: 250, y: 100, width: 150, height: 100 });
  });
  it('maps the drawn frame onto the target', () => {
    expect(frameTransform(base, { x: 175, y: 150, width: 150, height: 100 })).toBe('translate(-50%, -50%) scale(2)');
  });
});

describe('buildScene', () => {
  it('names places in the reader’s translation', () => {
    const scene = buildScene({ view: 'jonah-flight', period: 'assyria', places: ['joppa', 'tarshish'], routes: [] }, 'UTT')!;
    expect(scene.places.map((p) => p.name)).toEqual(['Йоппія', 'Тарсіс']);
  });
  it('is null for an unknown view', () => {
    expect(buildScene({ view: 'nope', period: 'assyria', places: [], routes: [] }, 'UBIO')).toBeNull();
  });
});

describe('map tasks of the gallery', () => {
  const tasks = gallery.lessons[0].blocks
    .filter((b) => b.blockType === 'map_task')
    .map((b) => mapTaskPayload.parse(b.payload));
  const named = (task: (typeof tasks)[number]) =>
    task.kind === 'find' ? [task.target, ...task.decoys] : task.kind === 'route' ? task.stops : [task.place];

  it('has all three kinds', () => expect(tasks.map((t) => t.kind).sort()).toEqual(['event', 'find', 'route']));

  // §7: on a 320 px screen (a map 264 px wide) no two points share a finger.
  it('keeps the points of a task inside the frame and 44 px apart', () => {
    const width = 264;
    for (const task of tasks) {
      const scene = buildScene({ view: task.view, period: task.period, places: named(task), routes: [] }, 'UBIO')!;
      expect(scene.places.map((p) => p.id)).toEqual(named(task));
      const sheet = SHEETS[scene.sheet];
      const frame = frameFor(sheet, scene.box, scene.aspect);
      const points = scene.places.map((p) => {
        const [x, y] = project(sheet, p.at);
        return [((x - frame.x) / frame.width) * width, ((y - frame.y) / frame.height) * (width / scene.aspect)];
      });
      points.forEach(([x, y], i) => {
        expect(x >= 0 && x <= width && y >= 0 && y <= width / scene.aspect, scene.places[i].id).toBe(true);
        points.slice(i + 1).forEach(([x2, y2], j) => {
          expect(Math.hypot(x - x2, y - y2), `${scene.places[i].id}–${scene.places[i + j + 1].id}`).toBeGreaterThanOrEqual(44);
        });
      });
    }
  });
});

describe('map_task payload', () => {
  const base = { view: 'jesus-israel', period: 'jesus', explanation: 'x' };
  it.each([
    { kind: 'find', ...base, target: 'cana', decoys: ['cana'] },
    { kind: 'route', ...base, stops: ['cana', 'sychar'] },
    { kind: 'route', ...base, stops: ['cana', 'sychar', 'cana'] },
    { kind: 'event', ...base, place: 'cana', prompt: 'x', options: ['a', 'b'], correctIndex: 2 },
  ])('rejects %j', (payload) => expect(mapTaskPayload.safeParse(payload).success).toBe(false));
});

describe('roads of a route task', () => {
  const ends = (legs: ReturnType<typeof roadBetween>) => [legs![0].points[0], legs!.at(-1)!.points.at(-1)];

  it('follows the route of the gazetteer between two of its places, either way round', () => {
    const there = roadBetween('jerusalem', 'sychar', 'jesus')!;
    expect(there.flatMap((l) => l.points).length).toBeGreaterThan(2);
    expect(ends(there)).toEqual([PLACES.jerusalem.at, PLACES.sychar.at]);
    expect(ends(roadBetween('sychar', 'jerusalem', 'jesus'))).toEqual([PLACES.sychar.at, PLACES.jerusalem.at]);
    // Across two legs of one route, each keeping its mode.
    expect(roadBetween('gath-hepher', 'tarshish', 'assyria')!.map((l) => l.mode)).toEqual(['land', 'sea']);
  });

  it('knows none for places no route passes, or for another period', () => {
    expect(roadBetween('jerusalem', 'tiberias', 'jesus')).toBeNull();
    expect(roadBetween('jerusalem', 'sychar', 'assyria')).toBeNull();
  });
});

describe('labels and dots', () => {
  it.each([{}, { main: true }, { disputed: true }, { mark: 'correct' }, { mark: 'wrong', disputed: true }])(
    'keeps the name clear of the dot: %j',
    (state) => {
      // Near each edge in turn, so that every side gets used.
      for (const [x, y] of [[20, 100], [180, 100], [100, 12], [100, 188], [100, 100]]) {
        const place = { x, y, text: 'Капернаум', ...state };
        const r = dotRadius(place);
        const dot = { left: x - r, top: y - r, right: x + r, bottom: y + r };
        const { boxes, places } = layoutLabels(200, 200, [place], []);
        expect(places[0]).not.toBeNull();
        for (const box of boxes) expect(overlaps(box, dot), `${x},${y} ${places[0]}`).toBe(false);
      }
    },
  );
});

describe('the conquest period', () => {
  const blocks = mapBlocks.filter((block) => block.period === 'conquest');

  it('calls Joshua by both names, never just «Ісус»', () => {
    const cards = blocks.flatMap((b) => b.places).map((id) => PLACES[id].about + (PLACES[id].doubt ?? ''));
    const texts = [...cards, ...blocks.map((b) => JSON.stringify(b)), PERIODS.conquest.note ?? ''];
    for (const text of texts) expect(text).not.toMatch(/Ісус(?![а-яіїєґ]* Нави)/);
  });

  // The names of the tribes as they are drawn, lit ones larger, at 320, 360 and 390 px screens.
  it.each([264, 304, 334])('names every tribe apart at %i px', (width) => {
    const block = blocks.find((b) => b.view === 'conquest-tribes')!;
    for (const step of block.steps!) {
      const scene = buildScene({ ...block, routes: [], highlight: step.highlight }, 'UTT')!;
      const sheet = SHEETS[scene.sheet];
      const frame = frameFor(sheet, scene.box, scene.aspect);
      const screen = (at: readonly [number, number]) => {
        const [x, y] = project(sheet, at);
        return { x: ((x - frame.x) / frame.width) * width, y: ((y - frame.y) / frame.height) * (width / scene.aspect) };
      };
      const places = scene.places.map((p) => ({ ...screen(p.at), text: p.name, main: p.main }));
      const texts = scene.texts.map((t) => ({ ...screen(t.at), text: t.name, kind: t.kind, lit: t.lit }));
      const layout = layoutLabels(width, width / scene.aspect, places, texts);
      texts.forEach((t, i) => expect(layout.texts[i], `${t.text} at ${width}`).not.toBeNull());
    }
  });
});
