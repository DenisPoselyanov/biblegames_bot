import { describe, expect, it } from 'vitest';
import { frameFor, project, sheetHeight, unproject } from './projection';
import { SHEETS } from './sheets';

const sheets = Object.values(SHEETS);

describe('map projection', () => {
  it('puts the sheet corners on the picture corners', () => {
    for (const sheet of sheets) {
      expect(project(sheet, [sheet.west, sheet.north])).toEqual([0, 0]);
      const [x, y] = project(sheet, [sheet.east, sheet.south]);
      expect(x).toBeCloseTo(sheet.width, 6);
      expect(Math.abs(y - sheetHeight(sheet))).toBeLessThanOrEqual(0.5);
    }
  });

  it('round-trips a place', () => {
    const [lon, lat] = unproject(SHEETS.world, project(SHEETS.world, [43.153, 36.359]));
    expect(lon).toBeCloseTo(43.153, 9);
    expect(lat).toBeCloseTo(36.359, 9);
  });

  it('keeps a frame inside the sheet with the asked aspect', () => {
    const frame = frameFor(SHEETS.world, [-9, 24, 46, 46], 4 / 3);
    expect(frame.width / frame.height).toBeCloseTo(4 / 3, 9);
    expect(frame.x).toBeGreaterThanOrEqual(0);
    expect(frame.y).toBeGreaterThanOrEqual(0);
    expect(frame.x + frame.width).toBeLessThanOrEqual(SHEETS.world.width);
    expect(frame.y + frame.height).toBeLessThanOrEqual(sheetHeight(SHEETS.world));
  });
});
