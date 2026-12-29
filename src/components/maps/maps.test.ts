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
import { layoutLabels, overlaps } from './labelLayout';
import { focusFrame, frameTransform } from './mapCamera';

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

describe('labelLayout', () => {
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
