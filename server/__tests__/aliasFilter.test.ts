import { describe, expect, it } from 'vitest';
import { isRude } from '../services/aliasFilter';

describe('isRude', () => {
  it('catches swearing, also disguised', () => {
    for (const alias of ['хуй', 'Пиздець', 'похуй', 'Сука', 'с у к а', 'х.у.й', 'xyй', 'Мудак 7', 'заєбав', 'FUCK you', 'курва']) {
      expect(isRude(alias), alias).toBe(true);
    }
  });

  it('keeps ordinary names', () => {
    for (const alias of ['Мандрівник 1a2b3c', 'Себастьян', 'Сукач', 'Іван Сук', 'Хулія', 'Употреба', 'Небо', 'Анна О.',
      'Дух і Слово', 'Командор', 'Перебудова', 'Педагог', 'Облога', 'Dick', 'Scunthorpe', 'Небуденний', 'Єбус']) {
      expect(isRude(alias), alias).toBe(false);
    }
  });
});
