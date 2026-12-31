import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../catalogue/catalogue';
import { ATLAS, findPlaces } from './periods';

describe('atlas', () => {
  it('has all fourteen periods in order, each with a map', () => {
    expect(ATLAS.map((p) => p.order)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
    for (const period of ATLAS) expect(period.maps.length, period.id).toBeGreaterThan(0);
  });

  it('leaves no map of the gallery out', () => {
    expect(ATLAS.flatMap((p) => p.maps)).toHaveLength(ENTRIES.filter((e) => e.blockType === 'map').length);
  });

  it('gives the maps of a period different names', () => {
    for (const { id, maps } of ATLAS) expect(new Set(maps.map((m) => m.title)).size, id).toBe(maps.length);
  });

  it('finds a place by its name in any translation, whatever the apostrophe', () => {
    expect(findPlaces('ветил')).toContain('bethel-kingdom');
    expect(findPlaces('бетел')).toContain('bethel');
    expect(findPlaces('Бет-Ел')).toContain('bethel');
    expect(findPlaces("кір'ят")).toEqual(findPlaces('кір’ят'));
    expect(findPlaces('рим')[0]).toBe('rome');
    expect(findPlaces('я')).toEqual([]);
  });
});
