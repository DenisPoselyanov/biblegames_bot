import { describe, expect, it } from 'vitest';
import { startRoute } from './startParam';

describe('startRoute', () => {
  it('opens the join screen for a room link', () => {
    expect(startRoute('kahoot_ab12cd')).toBe('/play/kahoot/join?code=AB12CD');
  });

  it('opens the invitation of a friend', () => {
    expect(startRoute('f_abcdefgh23')).toBe('/profile?friend=ABCDEFGH23');
  });

  it('opens a duel', () => {
    const id = '0b0f8a52-6c1e-4b7e-9d0a-1c2d3e4f5a6b';
    expect(startRoute('duel_' + id)).toBe('/social/challenges/' + id);
  });

  it('stays put for anything else', () => {
    for (const param of ['', 'kahoot_', 'kahoot_AB12C', 'kahoot_AB12CD/../x', 'f_abc', 'f_ABCDEFGH01', 'f_ABCDEFGH23&x=1']) {
      expect(startRoute(param)).toBeNull();
    }
  });
});
