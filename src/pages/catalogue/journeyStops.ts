import type { LessonBlock } from '../../../contracts/api/learning';
import { splitLessonSections, splitTaskSteps } from '../learn/lessonSections';
import { ENTRIES } from './catalogue';

export interface JourneyStop {
  title: string;
  kind: string;
  blocks: LessonBlock[];
}

/** A stop per story or wrap-up section, and one per task. */
export function journeyStops(blocks: LessonBlock[]): JourneyStop[] {
  return splitLessonSections(blocks).flatMap((section) => {
    const parts = section.kind === 'practice' ? splitTaskSteps(section.blocks) : [section.blocks];
    return parts.map((part) => {
      const main = part.find((b) => b.blockType === 'heading') ?? part.find((b) => b.id.startsWith('catalogue-'))!;
      const heading = main.blockType === 'heading' ? String(main.payload.text) : null;
      const name = ENTRIES.find((e) => `catalogue-${e.key}` === main.id)?.name;
      return section.kind === 'practice'
        ? { title: name ?? section.title, kind: 'Завдання', blocks: part }
        : {
          title: heading ?? String(part.find((b) => b.blockType === 'scripture')?.payload.reference ?? section.title),
          kind: section.title,
          blocks: part,
        };
    });
  });
}
