/** What every catalogue format shares: how blocks sit on the page and when a step is done. */
import type { LessonBlock } from '../../../contracts/api/learning';
import { LessonBlockRenderer } from '../../components/learn/LessonBlockRenderer';
import { isInteractiveBlock } from '../learn/lessonSections';
import session from '../learn/LessonSession.module.css';

export function Blocks({ blocks }: { blocks: LessonBlock[] }) {
  return blocks.map((block) =>
    isInteractiveBlock(block) ? (
      <section key={block.id} className={session.taskCard}>
        <LessonBlockRenderer block={block} richBlocks />
      </section>
    ) : (
      <LessonBlockRenderer key={block.id} block={block} richBlocks />
    ),
  );
}
