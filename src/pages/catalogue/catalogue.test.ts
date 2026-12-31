import { afterEach, describe, expect, it, vi } from 'vitest';
import { LESSON_BLOCK_PAYLOAD_SCHEMAS } from '../../../contracts/schemas/lessonBlocks';
import { ENTRIES, filterEntries, loadSelection, moveKey, previewLesson } from './catalogue';
import { chatTurns } from './chatTurns';
import { caseOf, cardsOf } from './formatBlocks';
import { journeyStops } from './journeyStops';

afterEach(() => vi.unstubAllGlobals());

const stored = (value: string) => vi.stubGlobal('localStorage', { getItem: () => value, setItem: () => undefined });

describe('lesson catalogue', () => {
  it('has a named entry for every block type', () => {
    // `places_map` is retired: `map` replaces it (docs/BIBLE_MAPS.md §4.6).
    const types = new Set(ENTRIES.map((e) => e.blockType));
    expect(Object.keys(LESSON_BLOCK_PAYLOAD_SCHEMAS).filter((t) => !types.has(t) && t !== 'places_map')).toEqual([]);
    expect(ENTRIES.filter((e) => e.name === e.key)).toEqual([]);
    expect(new Set(ENTRIES.map((e) => e.key)).size).toBe(ENTRIES.length);
  });

  it('has a valid sample for every entry', () => {
    const broken = ENTRIES.filter((e) => !LESSON_BLOCK_PAYLOAD_SCHEMAS[e.blockType as keyof typeof LESSON_BLOCK_PAYLOAD_SCHEMAS].safeParse(e.payload).success);
    expect(broken.map((e) => e.key)).toEqual([]);
  });

  it('filters by category and by words in the name or description', () => {
    expect(filterEntries('', 'exercise').every((e) => e.category === 'exercise')).toBe(true);
    expect(filterEntries('  ХРОНОЛОГ ', 'all').map((e) => e.key)).toEqual(['order_events']);
    expect(filterEntries('хронолог', 'content')).toEqual([]);
  });

  it('drops unknown and repeated keys from a saved selection, and survives broken data', () => {
    stored(JSON.stringify(['text', 'gone', 'text', 'summary']));
    expect(loadSelection()).toEqual(['text', 'summary']);
    stored('not json');
    expect(loadSelection()).toEqual([]);
  });

  it('moves a block one place and ignores moves past the ends', () => {
    expect(moveKey(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveKey(['a', 'b'], 'a', -1)).toEqual(['a', 'b']);
  });

  it('builds a lesson in the chosen order', () => {
    const { lesson } = previewLesson('Мій урок', ['summary', 'text']);
    expect(lesson.blocks.map((b) => [b.blockType, b.position])).toEqual([['summary', 0], ['text', 1]]);
  });
});

describe('other formats', () => {
  const { lesson } = previewLesson('x', ['heading', 'text', 'question', 'dialogue', 'summary']);

  it('gives chat one message per line of dialogue', () => {
    expect(chatTurns(lesson.blocks).map((t) => t.kind)).toEqual(['day', 'say', 'card', 'say', 'say', 'say', 'say', 'say', 'say']);
  });

  it('keeps a heading with its card, and the mystery out of the evidence', () => {
    expect(cardsOf(lesson.blocks).map((c) => c.length)).toEqual([2, 1, 1, 1]);
    const { mystery, clues } = caseOf(lesson.blocks);
    expect(mystery?.blockType).toBe('question');
    expect(clues.map((c) => c.at(-1)!.blockType)).toEqual(['text', 'dialogue']);
  });
});

describe('journey stops', () => {
  it('keeps every block once, in order, with a stop per task', () => {
    const { lesson } = previewLesson('x', ENTRIES.map((e) => e.key));
    const stops = journeyStops(lesson.blocks);
    expect(stops.flatMap((s) => s.blocks)).toEqual(lesson.blocks);
    expect(stops.every((s) => s.title)).toBe(true);
    expect(stops.filter((s) => s.task).length).toBeGreaterThan(3);
  });
});
