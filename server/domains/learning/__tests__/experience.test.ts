import { describe, expect, it } from 'vitest';
import { lessonExperience } from '../../../../contracts/api/learning';
import { choices } from '../../../../design/profile-kit/runtime.mjs';
import { experienceFor, threshold } from '../experience';

describe('lesson experience', () => {
  it('uses increasing thresholds and keeps advancing beyond the overview', () => {
    expect([1, 2, 3, 10, 50, 100].map(threshold)).toEqual([0, 100, 210, 1260, 16660, 58410]);
    expect([0, 1, 2, 3, 8, 180].map(n => experienceFor(n).level)).toEqual([1, 2, 2, 3, 7, 52]);
    for (let n = 0; n < 700; n++) {
      const { xp, floor, next } = experienceFor(n);
      expect(xp).toBeGreaterThanOrEqual(floor);
      expect(xp).toBeLessThan(next);
    }
  });

  it('uses real, unique art and preserves starter choices in every slot', () => {
    const { unlocks } = lessonExperience.parse(experienceFor(0));
    expect(new Set(unlocks.map(u => u.slot + '/' + u.id)).size).toBe(unlocks.length);
    for (const u of unlocks) expect(choices[u.slot][u.id]).toBeTruthy();
    for (const slot of Object.keys(choices) as (keyof typeof choices)[]) {
      expect(unlocks.filter(u => u.slot === slot).length).toBeLessThan(Object.keys(choices[slot]).length);
    }
    expect(unlocks.filter(u => u.slot === 'event').map(u => u.level)).toEqual([10, 25, 50]);
  });
});
