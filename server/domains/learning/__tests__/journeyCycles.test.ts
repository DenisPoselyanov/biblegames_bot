import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadJourneyCycles } from '../../../../scripts/dev/journeyCycles';
import { INTERACTIVE_LESSON_BLOCK_TYPES } from '../../../../contracts/index';
import { scripturePayload } from '../../../../contracts/schemas/lessonBlocks';
import { parseBibleReference } from '../../../../src/lib/bibleReference';

const cycles = loadJourneyCycles();
const rows = cycles.flatMap((c) => c.rows);
const later = cycles.slice(1).flatMap((c) => c.rows);

describe('journey cycles', () => {
  it('follow the overview lesson by lesson, without a gap', () => {
    const doc = readFileSync(new URL('../../../../docs/JOURNEY_180_DRAFT.md', import.meta.url), 'utf8');
    const steps = [...doc.matchAll(/^\| \d+ \| \*\*(.+?)\*\* \| ([^|]+) \|/gm)].map((m) => [m[1], m[2]!.trim()]);
    const written = rows.map(({ lesson }) => {
      const passage = scripturePayload.parse(lesson.blocks.find((b) => b.blockType === 'scripture')?.payload);
      expect(parseBibleReference(passage.reference)).not.toBeNull();
      return [lesson.title, passage.reference];
    });
    expect(written).toEqual(steps.slice(0, rows.length));
  });

  it('keep every lesson, goal and module apart', () => {
    for (const ids of [rows.map((r) => r.lesson.lessonId), rows.map((r) => r.lesson.objectiveId), cycles.flatMap((c) => c.modules.map((m) => m.id))]) {
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('ask for something different: two or more kinds of task and no lesson with the same mix in a row', () => {
    const interactive = INTERACTIVE_LESSON_BLOCK_TYPES as readonly string[];
    const mixes = later.map(({ lesson }) => lesson.blocks.map((b) => b.blockType).filter((t) => interactive.includes(t)));
    for (const [i, mix] of mixes.entries()) {
      expect(new Set(mix).size, later[i]!.lesson.lessonId).toBeGreaterThanOrEqual(2);
      if (i > 0) expect(mix.join(), later[i]!.lesson.lessonId).not.toBe(mixes[i - 1]!.join());
    }
  });

  it('do not let the reader guess by position or length', () => {
    const questions = later.flatMap((r) => r.lesson.blocks.filter((b) => b.blockType === 'question').map((b) => b.payload as { options: string[]; correctIndex: number }));
    const at = [0, 1, 2].map((i) => questions.filter((q) => q.correctIndex === i).length);
    expect(Math.max(...at) / questions.length).toBeLessThan(0.65);
    const longest = questions.filter((q) => q.options[q.correctIndex]!.length === Math.max(...q.options.map((o) => o.length))).length;
    expect(longest / questions.length).toBeLessThan(0.65);
  });
});
