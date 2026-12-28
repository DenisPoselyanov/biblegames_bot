import type { LessonBlock } from '../../../contracts/api/learning';
import type { IconName } from '../../components/Icon';
import { splitLessonSections, splitTaskSteps } from '../learn/lessonSections';
import { ENTRIES } from './catalogue';

export interface JourneyStop {
  /** Section the stop belongs to; stops of one chapter share a stretch of road. */
  chapter: string;
  title: string;
  task: boolean;
  icon: IconName;
  blocks: LessonBlock[];
}

/** So a row of tasks doesn't read as the same stop repeated. */
const TASK_ICONS: Record<string, IconName> = {
  question: 'target',
  true_false: 'check',
  order_events: 'clock',
  match_pairs: 'refresh',
  fill_blank: 'book',
  scenario: 'users',
  reveal: 'search',
  memory_verse: 'heart',
  memory_pairs: 'brain',
  verse_builder: 'book-open',
  spot_error: 'warning',
  branch: 'users',
  reflection: 'sparkles',
};

/** A stop per story or wrap-up section, and one per task. */
export function journeyStops(blocks: LessonBlock[]): JourneyStop[] {
  return splitLessonSections(blocks).flatMap((section) => {
    const task = section.kind === 'practice';
    const parts = task ? splitTaskSteps(section.blocks) : [section.blocks];
    return parts.map((part) => {
      const main = part.find((b) => b.blockType === 'heading') ?? part.find((b) => b.id.startsWith('catalogue-'))!;
      const scripture = part.find((b) => b.blockType === 'scripture');
      const name = main.blockType === 'heading'
        ? String(main.payload.text)
        : task
          ? ENTRIES.find((e) => `catalogue-${e.key}` === main.id)?.name
          : scripture && String(scripture.payload.reference);
      const taskIcon = part.map((b) => TASK_ICONS[b.blockType]).find(Boolean) ?? 'target';
      const icon: IconName = task ? taskIcon : scripture ? 'book' : section.kind === 'story' ? 'book-open' : 'sparkles';
      return { chapter: section.title, title: name ?? section.title, task, icon, blocks: part };
    });
  });
}
