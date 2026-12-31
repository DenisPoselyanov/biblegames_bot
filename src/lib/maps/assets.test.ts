/** Size budgets of docs/BIBLE_MAPS.md §4.6; the files come from `npm run maps:build`. */
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { project, sheetHeight } from './projection';
import { SHEETS } from './sheets';

const file = (name: string) => new URL(`../../assets/maps/${name}`, import.meta.url);
const KB = 1024;

describe('map assets', () => {
  it.each(Object.values(SHEETS))('keeps the $id sheet within budget', (sheet) => {
    for (const tone of ['light', 'dark']) {
      expect(statSync(file(`relief-${sheet.id}-${tone}.webp`)).size).toBeLessThanOrEqual(220 * KB);
    }
    const raw = readFileSync(file(`vector-${sheet.id}.json`));
    expect(gzipSync(raw).length).toBeLessThanOrEqual(60 * KB);
    expect(JSON.parse(raw.toString())).toMatchObject({ width: sheet.width, height: sheetHeight(sheet) });
  });

  it('keeps one map under 300 KB with its realm blobs', () => {
    const realms = JSON.parse(readFileSync(file('realms.json'), 'utf8')) as Record<string, { sheet: string }>;
    for (const sheet of Object.values(SHEETS)) {
      const blobs = Object.entries(realms)
        .filter(([, realm]) => realm.sheet === sheet.id)
        .map(([id]) => statSync(file(`realm-${id}.webp`)).size);
      for (const size of blobs) expect(size).toBeLessThanOrEqual(15 * KB);
      const load =
        statSync(file(`relief-${sheet.id}-light.webp`)).size +
        gzipSync(readFileSync(file(`vector-${sheet.id}.json`))).length +
        blobs.reduce((sum, size) => sum + size, 0);
      expect(load).toBeLessThanOrEqual(300 * KB);
    }
  });

  it('projects Jaffa onto the Israel sheet', () => {
    const [x, y] = project(SHEETS.israel, [34.753, 32.054]);
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(SHEETS.israel.width);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(sheetHeight(SHEETS.israel));
  });
});
