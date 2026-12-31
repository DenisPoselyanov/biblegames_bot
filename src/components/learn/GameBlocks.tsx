/**
 * Game-like lesson tasks: memory pairs, verse building and spot-the-error.
 * Same rules as `InteractiveBlocks.tsx`: client state only, real buttons,
 * state never shown by colour alone.
 */
import { useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { z } from 'zod';
import { Icon } from '../Icon';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { LessonVerdict, Kicker } from './InteractiveBlocks';
import { LessonActionSlot } from './lessonActionSlot';
import { useBlockState } from './lessonAnswersContext';
import type { memoryPairsPayload, spotErrorPayload, verseBuilderPayload } from './lessonBlockPayloads';
import { seededPermutation } from './interactiveBlockUtils';
import shared from './InteractiveBlocks.module.css';
import styles from './GameBlocks.module.css';

interface BlockProps<S extends z.ZodTypeAny> {
  blockId: string;
  payload: z.infer<S>;
}

/** How long two cards that don't match stay open. Long enough to read both. */
const MISMATCH_MS = 1100;

export function MemoryPairsBlock({ blockId, payload }: BlockProps<typeof memoryPairsPayload>) {
  // Card n belongs to pair n >> 1; even cards are the left side, odd the right.
  const deck = useMemo(() => seededPermutation(payload.pairs.length * 2, blockId), [payload.pairs.length, blockId]);
  const [progress, setProgress] = useBlockState<{ matched: number[]; misses: number }>(
    blockId,
    { matched: [], misses: 0 },
    (state) => ({ done: state.matched.length === payload.pairs.length, correct: null }),
  );
  const [open, setOpen] = useState<number[]>([]);
  const done = progress.matched.length === payload.pairs.length;

  useEffect(() => {
    if (open.length < 2) return;
    const timer = window.setTimeout(() => setOpen([]), MISMATCH_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  function flip(card: number) {
    if (open.includes(card)) return;
    if (open.length !== 1) {
      setOpen([card]);
      return;
    }
    if (open[0] >> 1 === card >> 1) {
      setProgress((prev) => ({ ...prev, matched: [...prev.matched, card >> 1] }));
      setOpen([]);
    } else {
      setProgress((prev) => ({ ...prev, misses: prev.misses + 1 }));
      setOpen([open[0], card]);
    }
  }

  return (
    <div className={shared.block}>
      <Kicker icon="brain">Гра пам’яті</Kicker>
      <p className={shared.prompt}>{payload.prompt}</p>
      <p className={shared.hint} role="status">
        Знайдено {progress.matched.length} з {payload.pairs.length}
      </p>
      <ul className={styles.deck}>
        {deck.map((card, position) => {
          const pair = payload.pairs[card >> 1];
          const found = progress.matched.includes(card >> 1);
          const up = found || open.includes(card);
          const text = card % 2 === 0 ? pair.left : pair.right;
          return (
            <li key={card}>
              <button
                type="button"
                className={cx(styles.card, up && styles.cardUp, found && styles.cardFound)}
                disabled={found}
                aria-label={up ? text : `Закрита картка ${position + 1}`}
                onClick={() => flip(card)}
              >
                {up ? <span>{text}</span> : <Icon name="sparkles" size={20} />}
                {found && <Icon name="check" size={14} />}
              </button>
            </li>
          );
        })}
      </ul>
      {done && (
        <LessonVerdict tone="correct" title="Усі пари знайдено">
          {progress.misses > 0 && <p className={shared.lessonVerdictText}>Хибних спроб: {progress.misses}.</p>}
        </LessonVerdict>
      )}
    </div>
  );
}

export function VerseBuilderBlock({ blockId, payload }: BlockProps<typeof verseBuilderPayload>) {
  const shuffled = useMemo(() => seededPermutation(payload.parts.length, blockId), [payload.parts.length, blockId]);
  const [state, setState] = useBlockState<{ picked: number[]; checked: boolean }>(
    blockId,
    { picked: [], checked: false },
    (s) => ({ done: s.checked, correct: s.picked.every((part, i) => payload.parts[part] === payload.parts[i]) }),
  );
  const { picked, checked } = state;
  const solved = checked && picked.every((part, i) => payload.parts[part] === payload.parts[i]);
  const actionSlot = useContext(LessonActionSlot);

  const checkButton = (
    <Button
      fullWidth
      size="lg"
      disabled={picked.length < payload.parts.length}
      onClick={() => setState((prev) => ({ ...prev, checked: true }))}
    >
      Перевірити
    </Button>
  );

  return (
    <div className={shared.block}>
      <Kicker icon="book-open">Склади вірш</Kicker>
      <blockquote className={shared.verse}>
        <p className={shared.verseText} aria-live="polite">
          {picked.length === 0 && <span className={styles.placeholder}>Тут з’явиться вірш</span>}
          {(solved || !checked ? picked : payload.parts.map((_, i) => i)).map((part) =>
            checked ? (
              <span key={part}>{payload.parts[part]} </span>
            ) : (
              <button
                key={part}
                type="button"
                className={styles.placed}
                aria-label={`${payload.parts[part]} — прибрати`}
                onClick={() => setState((prev) => ({ ...prev, picked: prev.picked.filter((p) => p !== part) }))}
              >
                {payload.parts[part]}
              </button>
            ),
          )}
        </p>
        <footer className={shared.verseMeta}>
          <cite>{payload.reference}</cite>
          <span className={shared.translation}>{payload.translation}</span>
        </footer>
      </blockquote>

      {!checked && (
        <>
          <p className={shared.hint}>Торкайся частин вірша по порядку</p>
          <div className={styles.pool}>
            {shuffled
              .filter((part) => !picked.includes(part))
              .map((part) => (
                <button
                  key={part}
                  type="button"
                  className={shared.chip}
                  onClick={() => setState((prev) => ({ ...prev, picked: [...prev.picked, part] }))}
                >
                  {payload.parts[part]}
                </button>
              ))}
          </div>
          {actionSlot ? createPortal(checkButton, actionSlot) : checkButton}
        </>
      )}

      {checked && (
        <LessonVerdict tone={solved ? 'correct' : 'wrong'} title={solved ? 'Вірш складено' : 'Не в тому порядку'}>
          {!solved && <p className={shared.lessonVerdictText}>Вище показано вірш так, як він звучить.</p>}
        </LessonVerdict>
      )}
      {checked && !solved && (
        <Button variant="tertiary" onClick={() => setState({ picked: [], checked: false })}>
          Спробувати ще раз
        </Button>
      )}
    </div>
  );
}

export function SpotErrorBlock({ blockId, payload }: BlockProps<typeof spotErrorPayload>) {
  const [chosen, setChosen] = useBlockState<number | null>(blockId, null, (state) => ({
    done: state !== null,
    correct: state === null ? null : state === payload.wrongIndex,
  }));
  const answered = chosen !== null;
  const right = chosen === payload.wrongIndex;

  return (
    <div className={shared.block}>
      <Kicker icon="target">Знайди помилку</Kicker>
      <p className={shared.prompt}>{payload.prompt}</p>
      <ol className={styles.segments}>
        {payload.segments.map((segment, index) => {
          const isError = answered && index === payload.wrongIndex;
          const missed = answered && index === chosen && !right;
          return (
            <li key={index}>
              <button
                type="button"
                className={cx(shared.chip, styles.segment, isError && shared.chipWrong, missed && shared.chipActive)}
                disabled={answered}
                onClick={() => setChosen(index)}
              >
                <span className={shared.chipLabel}>
                  <span className={cx(isError && styles.struck)}>{segment}</span>
                  {isError && <span className={styles.correction}>{payload.correction}</span>}
                  {missed && <span className={styles.note}>твій вибір — тут усе правильно</span>}
                </span>
                {isError && <Icon name="x" size={16} aria-label="тут помилка" />}
              </button>
            </li>
          );
        })}
      </ol>
      {answered && (
        <LessonVerdict tone={right ? 'correct' : 'wrong'} title={right ? 'Помилку знайдено' : 'Помилка в іншому місці'}>
          {payload.explanation && <p className={shared.lessonVerdictText}>{payload.explanation}</p>}
        </LessonVerdict>
      )}
      {answered && !right && (
        <Button variant="tertiary" onClick={() => setChosen(null)}>Спробувати ще раз</Button>
      )}
    </div>
  );
}
