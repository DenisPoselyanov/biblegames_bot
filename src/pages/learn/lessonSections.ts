/**
 * Phase 4.5 WS5 — variant C «Розділи». A lesson is split into up to four
 * sections (Історія → Писання → Перевір себе → Висновок) derived from block
 * types, so authors don't have to mark sections in content. Block order is
 * never changed: each section is a contiguous run, and the phases only move
 * forward.
 *
 * - **Висновок** — the trailing run of wrap-up blocks (summary, reflection, next_step).
 * - **Перевір себе** — from the first interactive block up to the wrap-up tail.
 * - **Писання** — from the first scripture block before the first task.
 * - **Історія** — everything before that.
 *
 * Empty sections are dropped; a section made only of headings is folded into
 * the next one (a lone heading is a title, not a section).
 */
import type { LessonBlock } from '../../../contracts/api/learning';
import { INTERACTIVE_LESSON_BLOCK_TYPES } from '../../components/learn/lessonBlockPayloads';
import type { BlockAnswer } from '../../components/learn/lessonAnswersStore';

export type LessonSectionKind = 'story' | 'scripture' | 'practice' | 'wrapup';

export interface LessonSection {
  kind: LessonSectionKind;
  title: string;
  blocks: LessonBlock[];
}

export const SECTION_TITLES: Record<LessonSectionKind, string> = {
  story: 'Історія',
  scripture: 'Писання',
  practice: 'Перевір себе',
  wrapup: 'Висновок',
};

const WRAPUP_TYPES = new Set(['summary', 'reflection', 'next_step']);
const INTERACTIVE = new Set<string>(INTERACTIVE_LESSON_BLOCK_TYPES);

export function isInteractiveBlock(block: LessonBlock): boolean {
  return INTERACTIVE.has(block.blockType);
}

/**
 * Interactive blocks that must be answered before «Далі» (F2). `memory_verse`
 * is a practice tool with no answer to give, so it never blocks the reader.
 */
export function isRequiredBlock(block: LessonBlock): boolean {
  return isInteractiveBlock(block) && block.blockType !== 'memory_verse';
}

/** Blocks with a right/wrong answer — the ones counted in «N з M» on the final screen. */
export function isGradedBlock(block: LessonBlock): boolean {
  switch (block.blockType) {
    case 'question':
      return typeof (block.payload as { correctIndex?: unknown }).correctIndex === 'number';
    case 'true_false':
    case 'order_events':
    case 'fill_blank':
    case 'match_pairs':
    case 'verse_builder':
    case 'spot_error':
    case 'map_task':
      return true;
    default:
      return false;
  }
}

export function splitLessonSections(blocks: LessonBlock[]): LessonSection[] {
  const n = blocks.length;
  if (n === 0) return [];

  let wrapStart = n;
  while (wrapStart > 0 && WRAPUP_TYPES.has(blocks[wrapStart - 1].blockType)) wrapStart--;

  let practiceStart = blocks.findIndex((b, i) => i < wrapStart && isInteractiveBlock(b));
  if (practiceStart < 0) practiceStart = wrapStart;

  let scriptureStart = blocks.findIndex((b, i) => i < practiceStart && b.blockType === 'scripture');
  if (scriptureStart < 0) scriptureStart = practiceStart;

  const raw: LessonSection[] = (
    [
      ['story', 0, scriptureStart],
      ['scripture', scriptureStart, practiceStart],
      ['practice', practiceStart, wrapStart],
      ['wrapup', wrapStart, n],
    ] as const
  ).map(([kind, from, to]) => ({ kind, title: SECTION_TITLES[kind], blocks: blocks.slice(from, to) }));

  const sections: LessonSection[] = [];
  let carry: LessonBlock[] = [];
  for (const section of raw) {
    if (section.blocks.length === 0) continue;
    const merged = [...carry, ...section.blocks];
    if (merged.every((b) => b.blockType === 'heading')) {
      carry = merged;
      continue;
    }
    sections.push({ ...section, blocks: merged });
    carry = [];
  }
  if (carry.length > 0) {
    if (sections.length > 0) sections[sections.length - 1].blocks.push(...carry);
    else sections.push({ kind: 'story', title: SECTION_TITLES.story, blocks: carry });
  }
  return sections;
}

/**
 * The practice section shown one task at a time: each step holds one
 * interactive block. What precedes the first task opens with it; a note that
 * follows a task stays with that task (the reader shows it after the answer).
 */
export function splitTaskSteps(blocks: LessonBlock[]): LessonBlock[][] {
  const steps: LessonBlock[][] = [];
  let lead: LessonBlock[] = [];
  for (const block of blocks) {
    if (isInteractiveBlock(block)) {
      steps.push([...lead, block]);
      lead = [];
    } else if (steps.length > 0) {
      steps[steps.length - 1].push(block);
    } else {
      lead.push(block);
    }
  }
  if (lead.length > 0) steps.push(lead);
  return steps;
}

/** Section to open on resume: the one holding the block after the server's checkpoint. */
export function resumeSectionIndex(sections: LessonSection[], checkpointBlockId: string | null | undefined): number {
  if (!checkpointBlockId) return 0;
  const at = sections.findIndex((s) => s.blocks.some((b) => b.id === checkpointBlockId));
  if (at < 0) return 0;
  const section = sections[at];
  const isLastInSection = section.blocks[section.blocks.length - 1].id === checkpointBlockId;
  return isLastInSection ? Math.min(at + 1, sections.length - 1) : at;
}

/** Required blocks of a section still waiting for an answer (F2). */
export function unansweredBlocks(section: LessonSection, answers: Record<string, BlockAnswer>): LessonBlock[] {
  return section.blocks.filter((b) => isRequiredBlock(b) && !answers[b.id]?.done);
}

export interface LessonResult {
  correct: number;
  total: number;
}

/**
 * «N з M завдань правильно». `null` when any graded block has no saved answer
 * (lesson resumed on another device, storage cleared) — a partial count would
 * be misleading, so the final screen just skips it (F1).
 */
export function lessonResult(blocks: LessonBlock[], answers: Record<string, BlockAnswer>): LessonResult | null {
  const graded = blocks.filter(isGradedBlock);
  if (graded.length === 0) return null;
  let correct = 0;
  for (const block of graded) {
    const answer = answers[block.id];
    if (!answer?.done || answer.correct === null) return null;
    if (answer.correct) correct++;
  }
  return { correct, total: graded.length };
}
