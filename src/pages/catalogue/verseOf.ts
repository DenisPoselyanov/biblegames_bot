import type { LessonBlock } from '../../../contracts/api/learning';

export interface Verse {
  text: string;
  reference: string;
  translation: string;
}

/** A verse quoted word for word in the lesson, to keep and to share. Never a retelling. */
export function verseOf(blocks: LessonBlock[]): Verse | null {
  for (const type of ['memory_verse', 'verse_builder', 'scripture']) {
    const block = blocks.find((b) => b.blockType === type && !b.payload.isParaphrase);
    if (!block) continue;
    const { text, parts, reference, translation } = block.payload as {
      text?: string;
      parts?: string[];
      reference: string;
      translation: string;
    };
    return { text: text ?? parts!.join(' '), reference, translation };
  }
  return null;
}
