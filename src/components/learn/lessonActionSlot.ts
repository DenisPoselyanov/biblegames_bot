import { createContext } from 'react';

/**
 * Where a task may put its own primary button (the reader's bottom bar), so
 * the screen keeps one main action. `null` outside the reader: the task then
 * renders the button inline.
 */
export const LessonActionSlot = createContext<HTMLElement | null>(null);
