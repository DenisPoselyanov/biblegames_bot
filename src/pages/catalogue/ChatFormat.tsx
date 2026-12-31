/**
 * «Листування»: the lesson arrives as a chat, one message at a time. Heroes say
 * only what Scripture quotes them saying; everything else is the narrator.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LessonBlock, LessonDetail } from '../../../contracts/api/learning';
import { ChatBubble } from '../../components/learn/ChatBubble';
import { LessonAnswersProvider } from '../../components/learn/LessonAnswersProvider';
import type { LessonAnswers } from '../../components/learn/lessonAnswersStore';
import { Button } from '../../components/ui';
import { remember } from '../places/review';
import { isWaiting } from './formatBlocks';
import { Blocks } from './formatParts';
import { LessonFinish } from './LessonFinish';
import { Frame } from './LessonFormats';
import { chatTurns, type Turn } from './chatTurns';
import styles from './NewFormats.module.css';

function Message({ turn }: { turn: Turn }): ReactNode {
  if (turn.kind === 'day') return <p className={styles.day}>{turn.text}</p>;
  if (turn.kind === 'card') return <Blocks blocks={[turn.block]} />;
  return (
    <ChatBubble from={turn.from} mine={turn.mine} note={turn.note}>
      <p>{turn.text}</p>
    </ChatBubble>
  );
}

export function ChatFormat({ lesson, onExit }: { lesson: LessonDetail; onExit: () => void }) {
  const turns = useMemo(() => chatTurns(lesson.blocks), [lesson.blocks]);
  const [answers, setAnswers] = useState<LessonAnswers>({});
  const [shown, setShown] = useState(1);
  const [finished, setFinished] = useState(false);
  const last = useRef<HTMLLIElement>(null);
  const current = turns[shown - 1];
  const blocks: LessonBlock[] = current?.kind === 'card' ? [current.block] : [];
  const waiting = isWaiting(blocks, answers);

  // A new message comes into view: a tall card from its top, a bubble by its bottom.
  useEffect(() => {
    if (shown > 1) last.current?.scrollIntoView({ block: current.kind === 'card' ? 'start' : 'nearest' });
  }, [shown, current]);

  function next() {
    if (shown < turns.length) return setShown(shown + 1);
    remember(lesson.blocks, answers);
    setFinished(true);
  }

  return (
    <LessonAnswersProvider answers={answers} setAnswers={setAnswers}>
      {finished ? (
        <LessonFinish
          lesson={lesson}
          title="Розмову завершено"
          count={turns.length}
          countLabel="повідомлень"
          answers={answers}
          celebrate
          onDone={onExit}
        />
      ) : (
        <Frame
          label={`Листування · ${shown} з ${turns.length}`}
          onClose={onExit}
          action={
            <Button fullWidth size="lg" disabled={waiting} onClick={next}>
              {waiting ? 'Спершу виконай завдання' : shown < turns.length ? 'Далі' : 'Завершити'}
            </Button>
          }
        >
          <ol className={styles.chat} aria-live="polite">
            {turns.slice(0, shown).map((turn, i) => (
              <li key={turn.key} ref={i === shown - 1 ? last : undefined} className={styles.turn}>
                <Message turn={turn} />
              </li>
            ))}
          </ol>
        </Frame>
      )}
    </LessonAnswersProvider>
  );
}
