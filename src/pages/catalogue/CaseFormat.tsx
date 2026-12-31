/** «Розслідування»: a question first, the lesson as evidence, then the answer. */
import { useMemo, useState } from 'react';
import type { LessonDetail } from '../../../contracts/api/learning';
import { Icon } from '../../components/Icon';
import { LessonAnswersProvider } from '../../components/learn/LessonAnswersProvider';
import type { LessonAnswers } from '../../components/learn/lessonAnswersStore';
import { Button, cx } from '../../components/ui';
import { remember } from '../places/review';
import { ENTRIES } from './catalogue';
import { caseOf, isWaiting } from './formatBlocks';
import { Blocks } from './formatParts';
import { LessonFinish } from './LessonFinish';
import { Frame } from './LessonFormats';
import styles from './NewFormats.module.css';

/** Enough evidence to venture an answer. */
const ENOUGH = 3;

export function CaseFormat({ lesson, onExit }: { lesson: LessonDetail; onExit: () => void }) {
  const { mystery, clues } = useMemo(() => caseOf(lesson.blocks), [lesson.blocks]);
  const [answers, setAnswers] = useState<LessonAnswers>({});
  const [found, setFound] = useState<number[]>([]);
  const [open, setOpen] = useState<number | 'verdict' | null>(null);
  const [finished, setFinished] = useState(false);
  const enough = found.length >= Math.min(ENOUGH, clues.length);

  const nameOf = (i: number) => {
    const block = clues[i].find((b) => b.blockType !== 'heading')!;
    return ENTRIES.find((e) => `catalogue-${e.key}` === block.id)?.name ?? `Доказ ${i + 1}`;
  };

  function finish() {
    remember(lesson.blocks, answers);
    setFinished(true);
  }

  let screen;
  if (finished) {
    screen = (
      <LessonFinish
        lesson={lesson}
        title="Справу розкрито!"
        count={found.length}
        countLabel="доказів зібрано"
        answers={answers}
        celebrate
        onDone={onExit}
      />
    );
  } else if (open === 'verdict' && mystery) {
    const waiting = isWaiting([mystery], answers);
    screen = (
      <Frame
        label="Твоя відповідь"
        onClose={() => setOpen(null)}
        action={
          <Button fullWidth size="lg" disabled={waiting} onClick={finish}>
            {waiting ? 'Спершу дай відповідь' : 'Закрити справу'}
          </Button>
        }
      >
        <Blocks blocks={[mystery]} />
      </Frame>
    );
  } else if (typeof open === 'number') {
    const waiting = isWaiting(clues[open], answers);
    screen = (
      <Frame
        key={open}
        label={`Доказ ${open + 1} з ${clues.length}`}
        onClose={() => setOpen(null)}
        action={
          <Button
            fullWidth
            size="lg"
            disabled={waiting}
            onClick={() => {
              setFound((list) => (list.includes(open) ? list : [...list, open]));
              setOpen(null);
            }}
          >
            {waiting ? 'Спершу виконай завдання' : 'Забрати доказ'}
          </Button>
        }
      >
        <div className={styles.card}>
          <Blocks blocks={clues[open]} />
        </div>
      </Frame>
    );
  } else {
    screen = (
      <Frame
        label="Розслідування"
        onClose={onExit}
        action={
          <Button fullWidth size="lg" disabled={!enough} onClick={mystery ? () => setOpen('verdict') : finish}>
            {!enough
              ? `Збери ще докази: ${found.length} з ${Math.min(ENOUGH, clues.length)}`
              : mystery
                ? 'Дати відповідь'
                : 'Закрити справу'}
          </Button>
        }
      >
        <header className={styles.mystery}>
          <Icon name="search" size={28} />
          <h1>{mystery ? String(mystery.payload.prompt) : lesson.title}</h1>
          <p>Відкривай докази в будь-якому порядку. Зібрано {found.length} з {clues.length}.</p>
        </header>
        <ul className={styles.evidence}>
          {clues.map((card, i) => (
            <li key={card[0].id}>
              <button type="button" className={cx(found.includes(i) && styles.taken)} onClick={() => setOpen(i)}>
                <Icon name={found.includes(i) ? 'check' : 'lock'} size={18} />
                <span>{nameOf(i)}</span>
                <small>{found.includes(i) ? 'зібрано' : `доказ ${i + 1}`}</small>
              </button>
            </li>
          ))}
        </ul>
      </Frame>
    );
  }

  return (
    <LessonAnswersProvider answers={answers} setAnswers={setAnswers}>
      {screen}
    </LessonAnswersProvider>
  );
}
