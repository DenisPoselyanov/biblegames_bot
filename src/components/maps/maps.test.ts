import { describe, expect, it } from 'vitest';
import gallery from '../../../data/lessons/components-gallery.json';
import {
  mapPayload,
  mapPeriodsSchema,
  mapPlacesSchema,
  mapRoutesSchema,
  mapViewsSchema,
} from '../../../contracts';
import { frameFor, project } from '../../lib/maps/projection';
import { SHEETS, type SheetId } from '../../lib/maps/sheets';
import { buildScene, PERIODS, PLACES, ROUTES, VIEWS } from './gazetteer';
import { samplePath } from '../../lib/maps/route';
import world from '../../assets/maps/vector-world.json';
import { SAMPLE_MAPS } from '../../pages/catalogue/maps/sampleMaps';
import { crosses, crossesLine, layoutLabels, overlaps } from './labelLayout';
import { focusFrame, frameTransform, clampFrame, containFrame, panFrame, zoomFrame } from './mapCamera';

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

describe('map blocks of the gallery', () => {
  it('has at least one', () => expect(mapBlocks.length).toBeGreaterThan(0));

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

describe('sea legs', () => {
  const sheet = SHEETS.world;
  // toPath in the build script: "M x y" and then relative steps of one "l".
  const rings = world.land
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
  const onLand = ([x, y]: readonly [number, number]) =>
    rings.filter((ring) => {
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const [ax, ay] = ring[i];
        const [bx, by] = ring[j];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      }
      return inside;
    }).length % 2 === 1;

  /** Sheet pixels per degree of longitude. */
  const degree = sheet.width / (sheet.east - sheet.west);

  it('stay at sea, and away from the shore outside ports and the Strait of Gibraltar', () => {
    for (const [id, route] of Object.entries(ROUTES)) {
      for (const leg of route.legs.filter((l) => l.mode === 'sea')) {
        const points = leg.through.map((p) => (typeof p === 'string' ? PLACES[p].at! : p));
        const ends = [points[0], points.at(-1)!].map((p) => project(sheet, p));
        const [west] = project(sheet, [-6.8, 36]);
        const [east] = project(sheet, [-4.5, 36]);
        for (const [x, y] of samplePath(points.map((p) => project(sheet, p)), 80)) {
          const toPort = Math.min(...ends.map(([ex, ey]) => Math.hypot(ex - x, ey - y)));
          if (toPort < 0.7 * degree) continue;
          const narrow = x > west && x < east;
          const clearance = narrow || toPort < 1.5 * degree ? 0 : 0.4 * degree;
          const near = [[0, 0], ...Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)])];
          const hit = near.some(([dx, dy]) => onLand([x + dx * clearance, y + dy * clearance]));
          expect(hit, `${id} at ${(x / degree + sheet.west).toFixed(2)}° E, y ${y.toFixed(0)}`).toBe(false);
        }
      }
    }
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
