import { describe, expect, it } from 'vitest';
import { LESSON_BLOCK_PAYLOAD_SCHEMAS } from '../../../contracts/schemas/lessonBlocks';
import { DAYS, GAMES, todaysDay } from './content';

describe('places content', () => {
  it('passes the same schemas as published lessons', () => {
    for (const { blocks } of [...DAYS, ...GAMES]) {
      for (const block of blocks) {
        const schema = LESSON_BLOCK_PAYLOAD_SCHEMAS[block.blockType as keyof typeof LESSON_BLOCK_PAYLOAD_SCHEMAS];
        expect(schema.safeParse(block.payload).error, block.id).toBeUndefined();
      }
    }
  });

  it('has unique block ids, so review items never overwrite each other', () => {
    const ids = [...DAYS, ...GAMES].flatMap((set) => set.blocks.map((b) => b.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('turns the page at local midnight', () => {
    expect(todaysDay(new Date(2026, 0, 1, 23, 59))).toBe(todaysDay(new Date(2026, 0, 1, 0, 1)));
    expect(todaysDay(new Date(2026, 0, 2))).not.toBe(todaysDay(new Date(2026, 0, 1)));
  });
});
