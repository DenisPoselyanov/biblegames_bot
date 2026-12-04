/**
 * Context + hook half of the F1 answer store (`lessonAnswersStore.ts`): the
 * provider lives in `LessonAnswersProvider.tsx`.
 */
import { createContext, useCallback, useContext, useState } from 'react';
import type { BlockAnswer, LessonAnswers } from './lessonAnswersStore';

export interface LessonAnswersContextValue {
  answers: LessonAnswers;
  setAnswer: (blockId: string, answer: BlockAnswer) => void;
}

export const LessonAnswersContext = createContext<LessonAnswersContextValue | null>(null);

export interface BlockVerdict {
  done: boolean;
  correct: boolean | null;
}

/**
 * `useState` for an interactive block that also reports whether the block is
 * answered and right, and restores the state from the lesson's saved answers.
 * `evaluate` derives the verdict from the state, so the two can't drift apart.
 */
export function useBlockState<T>(
  blockId: string,
  initial: T | (() => T),
  evaluate: (state: T) => BlockVerdict,
): [T, (next: T | ((prev: T) => T)) => void] {
  const ctx = useContext(LessonAnswersContext);
  const [local, setLocal] = useState<T>(() => {
    const saved = ctx?.answers[blockId];
    if (saved) return saved.state as T;
    return typeof initial === 'function' ? (initial as () => T)() : initial;
  });

  const setAnswer = ctx?.setAnswer;
  const setState = useCallback(
    (next: T | ((prev: T) => T)) => {
      const value = typeof next === 'function' ? (next as (p: T) => T)(local) : next;
      setLocal(value);
      // Reported at event time, never from inside a state updater, so the
      // provider is not updated while this block renders.
      setAnswer?.(blockId, { state: value, ...evaluate(value) });
    },
    // `evaluate` is a pure function of the block's payload, which doesn't
    // change while the block is mounted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setAnswer, blockId, local],
  );

  return [local, setState];
}
