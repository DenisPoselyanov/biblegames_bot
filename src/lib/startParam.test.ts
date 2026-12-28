import { describe, expect, it } from 'vitest';
import { startRoute } from './startParam';

describe('startRoute', () => {
  it('opens the join screen for a room link', () => {
    expect(startRoute('kahoot_ab12cd')).toBe('/play/kahoot/join?code=AB12CD');
  });

  it('stays put for anything else', () => {
    for (const param of ['', 'kahoot_', 'kahoot_AB12C', 'kahoot_AB12CD/../x', 'f_abc']) {
      expect(startRoute(param)).toBeNull();
    }
  });
});
