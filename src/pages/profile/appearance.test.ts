import { describe, expect, it, vi, afterEach } from 'vitest';
import { art, choices } from '../../../design/profile-kit/runtime.mjs';
import { initial, loadAppearance, motifs, parseAppearance, saveAppearance, showcase } from './appearance';

afterEach(() => vi.unstubAllGlobals());

describe('journey profile', () => {
  it('restores the current art catalog and discards untrusted markup or obsolete choices', () => {
    for (const raw of [null, 'null', '{', '{}', '[]']) expect(parseAppearance(raw)).toEqual(initial);
    for (const slot of Object.keys(choices)) {
      const recipe = { ...initial.recipe, [slot]: '<script>' };
      expect(parseAppearance(JSON.stringify({ recipe, shopAvatar: false }))).toEqual(initial);
    }
    const parsed = parseAppearance(JSON.stringify({ ...initial, pin: 'unknown', rank: 100,
      recipe: { ...initial.recipe, sky: 'sage', extra: 'unexpected' } }));
    expect(parsed).toEqual({ ...initial, recipe: { ...initial.recipe, sky: 'sage' } });
    expect(art.compose(parsed.recipe).cover).toContain('<svg');
    for (const id of Object.values(motifs)) expect(art.badge(id)).toContain('<svg');
  });

  it('only pins existing earned achievements and caps the showcase at four', () => {
    expect(showcase([], 'aesthete')).toEqual([]);
    expect(showcase(['unknown','cartographer','cartographer'], 'aesthete').map(a => a.id)).toEqual(['cartographer']);
    const earned = showcase(Object.keys(motifs), 'mastery-expert');
    expect(earned).toHaveLength(4);
    expect(earned[0].id).toBe('mastery-expert');
  });

  it('isolates accounts and reports unavailable device storage', () => {
    const values = new Map<string,string>();
    vi.stubGlobal('localStorage', { getItem: values.get.bind(values), setItem: values.set.bind(values) });
    const look = { ...initial, shopAvatar: false, pin: 'aesthete' };
    expect(saveAppearance('one', look)).toBe(true);
    expect(loadAppearance('one')).toEqual(look);
    expect(loadAppearance('two')).toEqual(initial);
    vi.stubGlobal('localStorage', undefined);
    expect(saveAppearance('one', look)).toBe(false);
    expect(loadAppearance('one')).toEqual(initial);
  });
});
