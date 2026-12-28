/** «Картки»: one idea per screen, swiped or tapped through like stories. */
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import type { LessonDetail } from '../../../contracts/api/learning';
import { LessonAnswersProvider } from '../../components/learn/LessonAnswersProvider';
import type { LessonAnswers } from '../../components/learn/lessonAnswersStore';
import { Button, cx } from '../../components/ui';
import { remember } from '../places/review';
import { cardsOf, isWaiting } from './formatBlocks';
import { Blocks } from './formatParts';
import { LessonFinish } from './LessonFinish';
import { Frame } from './LessonFormats';
import styles from './NewFormats.module.css';

/** A sideways drag this long turns the card. */
const SWIPE = 60;

interface Props {
  lesson: LessonDetail;
  onExit: () => void;
  label?: string;
  finishTitle?: string;
  /** What to keep from the answers. */
  record?: (blocks: LessonDetail['blocks'], answers: LessonAnswers) => void;
}

export function StoriesFormat({ lesson, onExit, label = 'Картки', finishTitle = 'Усі картки пройдено', record = remember }: Props) {
  const cards = useMemo(() => cardsOf(lesson.blocks), [lesson.blocks]);
  const [answers, setAnswers] = useState<LessonAnswers>({});
  const [at, setAt] = useState(0);
  const [finished, setFinished] = useState(false);
  const from = useRef<{ x: number; y: number } | null>(null);
  const waiting = isWaiting(cards[at] ?? [], answers);

  function go(to: number) {
    if (to < 0 || (to > at && waiting)) return;
    if (to < cards.length) return setAt(to);
    record(lesson.blocks, answers);
    setFinished(true);
  }

  function release(e: PointerEvent) {
    const start = from.current;
    from.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > 2 * Math.abs(e.clientY - start.y)) go(at + (dx < 0 ? 1 : -1));
  }

  return (
    <LessonAnswersProvider answers={answers} setAnswers={setAnswers}>
      {finished ? (
        <LessonFinish
          lesson={lesson}
          title={finishTitle}
          count={cards.length}
          countLabel="карток"
          answers={answers}
          celebrate
          onDone={onExit}
        />
      ) : (
        <Frame
          key={at}
          label={`${label} · ${at + 1} з ${cards.length}`}
          onClose={onExit}
          action={
            <div className={styles.pair}>
              {at > 0 && (
                <Button variant="secondary" size="lg" onClick={() => go(at - 1)}>Назад</Button>
              )}
              <Button fullWidth size="lg" disabled={waiting} onClick={() => go(at + 1)}>
                {waiting ? 'Спершу виконай завдання' : at < cards.length - 1 ? 'Далі' : 'Завершити'}
              </Button>
            </div>
          }
        >
          <ol className={styles.segments} aria-hidden="true">
            {cards.map((card, i) => (
              <li key={card[0].id} className={cx(i <= at && styles.seen)} />
            ))}
          </ol>
          <div
            className={styles.card}
            onPointerDown={(e) => {
              // A drag that starts on a control belongs to that control.
              from.current = (e.target as Element).closest('button, input, textarea, summary, a')
                ? null
                : { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={release}
          >
            <Blocks blocks={cards[at]} />
          </div>
        </Frame>
      )}
    </LessonAnswersProvider>
  );
}
