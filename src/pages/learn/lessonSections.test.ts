import { describe, expect, it } from 'vitest';
import type { LessonBlock } from '../../../contracts/api/learning';
import showcase from '../../../data/lessons/showcase-jonah.json';
import {
  lessonResult,
  resumeSectionIndex,
  splitLessonSections,
  splitTaskSteps,
  unansweredBlocks,
  type LessonSection,
} from './lessonSections';

function blocks(...types: string[]): LessonBlock[] {
  return types.map((blockType, i) => ({
    id: `b${i + 1}`,
    position: i,
    blockType,
    schemaVersion: 1,
    payload: blockType === 'question' ? { correctIndex: 0 } : {},
  }));
}

function showcaseLesson(index: number): LessonBlock[] {
  const lesson = showcase.lessons[index];
  return lesson.blocks.map((b, i) => ({
    id: `${lesson.id}-b${i + 1}`,
    position: i,
    blockType: b.blockType,
    schemaVersion: 1,
    payload: b.payload as Record<string, unknown>,
  }));
}

const shape = (sections: LessonSection[]) => sections.map((s) => [s.title, s.blocks.map((b) => b.blockType)]);

describe('splitLessonSections', () => {
  it('splits «Йона 1» into the four sections of mockup C, in block order', () => {
    expect(shape(splitLessonSections(showcaseLesson(0)))).toEqual([
      ['Історія', ['heading', 'text', 'image']],
      ['Писання', ['scripture', 'explanation', 'glossary', 'character_card']],
      ['Перевір себе', ['order_events', 'question']],
      ['Висновок', ['reflection', 'summary', 'next_step']],
    ]);
  });

  it('folds a heading-only section into the next one («Йона 2»)', () => {
    expect(shape(splitLessonSections(showcaseLesson(1)))).toEqual([
      ['Писання', ['heading', 'scripture']],
      [
        'Перевір себе',
        ['fill_blank', 'true_false', 'match_pairs', 'reveal', 'explanation', 'memory_verse', 'scenario'],
      ],
      ['Висновок', ['summary', 'next_step']],
    ]);
  });

  it('never reorders or drops blocks', () => {
    const all = showcaseLesson(0);
    expect(splitLessonSections(all).flatMap((s) => s.blocks)).toEqual(all);
  });

  it('handles lessons without tasks, scripture or wrap-up', () => {
    expect(shape(splitLessonSections(blocks('text', 'text')))).toEqual([['Історія', ['text', 'text']]]);
    expect(shape(splitLessonSections(blocks('question', 'text')))).toEqual([['Перевір себе', ['question', 'text']]]);
    expect(shape(splitLessonSections(blocks('heading')))).toEqual([['Історія', ['heading']]]);
    expect(splitLessonSections([])).toEqual([]);
  });

  it('a trailing heading stays with the last section', () => {
    expect(shape(splitLessonSections(blocks('text', 'heading')))).toEqual([['Історія', ['text', 'heading']]]);
  });
});

describe('resumeSectionIndex', () => {
  const sections = splitLessonSections(showcaseLesson(0));
  it('starts at the first section without a checkpoint', () => {
    expect(resumeSectionIndex(sections, null)).toBe(0);
    expect(resumeSectionIndex(sections, 'unknown')).toBe(0);
  });
  it('opens the next section when the checkpoint closed a section', () => {
    expect(resumeSectionIndex(sections, 'lesson_showcase-jonah-1-b3')).toBe(1);
  });
  it('stays in the section when the checkpoint is inside it (legacy per-block progress)', () => {
    expect(resumeSectionIndex(sections, 'lesson_showcase-jonah-1-b5')).toBe(1);
  });
  it('never goes past the last section', () => {
    expect(resumeSectionIndex(sections, 'lesson_showcase-jonah-1-b12')).toBe(3);
  });
});

describe('unansweredBlocks (F2)', () => {
  const [practice] = splitLessonSections(blocks('question', 'memory_verse', 'reveal'));
  it('lists required tasks without an answer; memory_verse never blocks', () => {
    expect(unansweredBlocks(practice, {}).map((b) => b.blockType)).toEqual(['question', 'reveal']);
    expect(
      unansweredBlocks(practice, {
        b1: { state: 0, done: true, correct: true },
        b3: { state: true, done: true, correct: null },
      }),
    ).toEqual([]);
  });
});

describe('lessonResult (F3)', () => {
  const lesson = blocks('question', 'reveal', 'true_false', 'scenario');
  it('counts graded tasks only', () => {
    expect(
      lessonResult(lesson, {
        b1: { state: 0, done: true, correct: true },
        b2: { state: true, done: true, correct: null },
        b3: { state: {}, done: true, correct: false },
        b4: { state: 1, done: true, correct: null },
      }),
    ).toEqual({ correct: 1, total: 2 });
  });
  it('returns null when an answer is missing (resumed on another device)', () => {
    expect(lessonResult(lesson, { b1: { state: 0, done: true, correct: true } })).toBeNull();
  });
  it('returns null for a lesson without graded tasks', () => {
    expect(lessonResult(blocks('text', 'reveal'), {})).toBeNull();
  });
});

describe('splitTaskSteps', () => {
  const kinds = (steps: LessonBlock[][]) => steps.map((step) => step.map((b) => b.blockType));

  it('gives every task its own step and keeps the notes beside it', () => {
    const steps = splitTaskSteps(blocks('explanation', 'question', 'explanation', 'order_events'));
    expect(kinds(steps)).toEqual([
      ['explanation', 'question', 'explanation'],
      ['order_events'],
    ]);
  });

  it('keeps a section without tasks as one step', () => {
    expect(kinds(splitTaskSteps(blocks('text', 'text')))).toEqual([['text', 'text']]);
    expect(splitTaskSteps([])).toEqual([]);
  });
});
