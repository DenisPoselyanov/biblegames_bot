import type { LessonBlock } from '../../../contracts/api/learning';

export type Turn =
  | { key: string; kind: 'day'; text: string }
  | { key: string; kind: 'say'; from: string; text: string; note?: string; mine?: boolean }
  | { key: string; kind: 'card'; block: LessonBlock };

const NARRATOR = 'Оповідач';

/** Plain sentences the narrator can simply say. */
const NARRATED: Record<string, string> = {
  text: 'text',
  explanation: 'text',
  summary: 'text',
  next_step: 'text',
  reflection: 'prompt',
};

export function chatTurns(blocks: LessonBlock[]): Turn[] {
  return blocks.flatMap((block): Turn[] => {
    const key = block.id;
    const p = block.payload as Record<string, unknown>;
    if (block.blockType === 'heading') return [{ key, kind: 'day', text: String(p.text) }];
    if (NARRATED[block.blockType]) return [{ key, kind: 'say', from: NARRATOR, text: String(p[NARRATED[block.blockType]]) }];
    if (block.blockType === 'glossary') return [{ key, kind: 'say', from: NARRATOR, text: `${p.term}: ${p.definition}` }];
    // A reading task keeps its own card; a plain quotation is a message from Scripture.
    if (block.blockType === 'scripture' && !p.reading) {
      return [{
        key,
        kind: 'say',
        from: p.isParaphrase ? NARRATOR : 'Писання',
        text: String(p.text),
        note: `${p.reference} · ${p.translation}`,
      }];
    }
    if (block.blockType === 'dialogue') {
      const { lines, hero, translation } = p as {
        lines: Array<{ speaker: string; text: string; reference: string }>;
        hero?: string;
        translation: string;
      };
      return lines.map((line, i) => ({
        key: `${key}-${i}`,
        kind: 'say',
        from: line.speaker,
        text: line.text,
        note: `${line.reference} · ${translation}`,
        mine: line.speaker === hero,
      }));
    }
    return [{ key, kind: 'card', block }];
  });
}
