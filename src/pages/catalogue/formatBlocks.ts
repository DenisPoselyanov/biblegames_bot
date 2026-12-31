import type { LessonBlock } from '../../../contracts/api/learning';
import type { LessonAnswers } from '../../components/learn/lessonAnswersStore';
import { isGradedBlock, isRequiredBlock } from '../learn/lessonSections';

/** One screenful each: a heading travels with the block it opens. */
export function cardsOf(blocks: LessonBlock[]): LessonBlock[][] {
  const cards: LessonBlock[][] = [];
  let lead: LessonBlock[] = [];
  for (const block of blocks) {
    if (block.blockType === 'heading') {
      lead.push(block);
      continue;
    }
    cards.push([...lead, block]);
    lead = [];
  }
  if (lead.length > 0) cards.push(lead);
  return cards;
}

/** «Розслідування»: the mystery is the first question with a right answer; the rest is evidence. */
export function caseOf(blocks: LessonBlock[]) {
  const mystery = blocks.find((b) => b.blockType === 'question' && isGradedBlock(b)) ?? null;
  const wrapUp = new Set(['summary', 'reflection', 'next_step']);
  const clues = cardsOf(blocks.filter((b) => b !== mystery && !wrapUp.has(b.blockType)))
    .filter((card) => card.some((b) => b.blockType !== 'heading'));
  return { mystery, clues };
}

/** A step is waiting while one of its tasks has no answer yet. */
export const isWaiting = (blocks: LessonBlock[], answers: LessonAnswers) =>
  blocks.some((b) => isRequiredBlock(b) && !answers[b.id]?.done);
