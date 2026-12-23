/** The four vector scenes a design-v2 cover can show (`CoverScene.tsx`). */
export type CoverSceneName = 'sea' | 'mountain' | 'lamp' | 'path';

const KEYWORDS: Array<[CoverSceneName, RegExp]> = [
  ['sea', /йон[аиіу]|корабел|мор[еяі]|хвил|риб|потоп|ковчег|jonah|noah/i],
  ['mountain', /гор[аиіу](?![а-яіїєґ])|синай|мойсе|вихід|заповід|moses|exodus/i],
  ['lamp', /світл|світильник|псал|молитв|мудр|притч|psalm|proverb/i],
  ['path', /шлях|дорог|подорож|авраам|пустел|abraham/i],
];

const FALLBACK: CoverSceneName[] = ['mountain', 'path', 'lamp'];

/** Small deterministic hash: same id, same picture on every device. */
export function coverHash(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9973;
  }
  return hash;
}

/**
 * Picks the scene from the content's own words (title or id); unknown content
 * falls back to a stable choice. `sea` is never a fallback — a ship says
 * "Йона", so it only shows up when the text does.
 */
export function coverSceneFor(text: string): CoverSceneName {
  for (const [scene, pattern] of KEYWORDS) {
    if (pattern.test(text)) return scene;
  }
  return FALLBACK[coverHash(text) % FALLBACK.length];
}
