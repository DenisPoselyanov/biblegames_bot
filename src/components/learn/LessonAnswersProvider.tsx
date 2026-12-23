import { useCallback, useMemo, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { LessonAnswersContext } from './lessonAnswersContext';
import type { BlockAnswer, LessonAnswers } from './lessonAnswersStore';

/** Gives a lesson's interactive blocks one shared, restorable answer map (Phase 4.5 WS5, F1/F2). */
export function LessonAnswersProvider({
  answers,
  setAnswers,
  children,
}: {
  answers: LessonAnswers;
  setAnswers: Dispatch<SetStateAction<LessonAnswers>>;
  children: ReactNode;
}) {
  const setAnswer = useCallback(
    (blockId: string, answer: BlockAnswer) => setAnswers((prev) => ({ ...prev, [blockId]: answer })),
    [setAnswers],
  );
  const value = useMemo(() => ({ answers, setAnswer }), [answers, setAnswer]);
  return <LessonAnswersContext.Provider value={value}>{children}</LessonAnswersContext.Provider>;
}
