import { describe, expect, it } from 'vitest';
import { coverSceneFor } from './coverScene';

describe('coverSceneFor', () => {
  it('reads the scene from the title', () => {
    expect(coverSceneFor('Книга Йони')).toBe('sea');
    expect(coverSceneFor('Йона тікає')).toBe('sea');
    expect(coverSceneFor('Мойсей на горі Синай')).toBe('mountain');
    expect(coverSceneFor('Псалми')).toBe('lamp');
    expect(coverSceneFor('Подорож Авраама')).toBe('path');
  });

  it('is stable for unknown content', () => {
    expect(coverSceneFor('plan-42')).toBe(coverSceneFor('plan-42'));
  });
});
