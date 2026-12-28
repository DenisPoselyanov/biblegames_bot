/**
 * What the player has walked, kept on this device only: tasks to bring back
 * later (spaced repetition) and the days of «Урок дня».
 */
import type { LessonBlock } from '../../../contracts/api/learning';
import type { LessonAnswers } from '../../components/learn/lessonAnswersStore';
import { isGradedBlock } from '../learn/lessonSections';

export interface ReviewItem {
  id: string;
  blockType: string;
  payload: Record<string, unknown>;
  due: number;
  step: number;
}

const DAY = 24 * 60 * 60 * 1000;
/** Days until a task comes back, by how many times in a row it was right. */
const GAPS = [1, 3, 7, 16, 35];
const ITEMS_KEY = 'bg.places.review';
const DAYS_KEY = 'bg.places.days';

function read<T>(key: string): T[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(saved) ? (saved as T[]) : [];
  } catch {
    return [];
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or a full store: the progress lasts until the page closes.
  }
}

export const loadItems = () => read<ReviewItem>(ITEMS_KEY);

function scheduled(block: Pick<ReviewItem, 'id' | 'blockType' | 'payload'>, step: number, now: number): ReviewItem {
  const { id, blockType, payload } = block;
  return { id, blockType, payload, step, due: now + GAPS[Math.min(step, GAPS.length - 1)] * DAY };
}

/** Saves the answered, graded tasks of a finished lesson. */
export function remember(blocks: LessonBlock[], answers: LessonAnswers, now = Date.now()): void {
  const items = new Map(loadItems().map((item) => [item.id, item]));
  for (const block of blocks.filter(isGradedBlock)) {
    const answer = answers[block.id];
    if (answer?.done && answer.correct !== null) items.set(block.id, scheduled(block, answer.correct ? 1 : 0, now));
  }
  write(ITEMS_KEY, [...items.values()]);
}

/** Right answers push the task further out; a mistake brings it back tomorrow. */
export function reschedule(id: string, correct: boolean, now = Date.now()): void {
  write(ITEMS_KEY, loadItems().map((item) => (item.id === id ? scheduled(item, correct ? item.step + 1 : 0, now) : item)));
}

export const dueItems = (items: ReviewItem[], now = Date.now()) =>
  items.filter((item) => item.due <= now).sort((a, b) => a.due - b.due);

/** Local calendar day, so a lesson at 23:50 counts for that evening. */
export function dayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export const loadDays = () => read<string>(DAYS_KEY);

export function markDay(date = new Date()): void {
  write(DAYS_KEY, [...new Set([...loadDays(), dayKey(date)])].slice(-60));
}

/** Days in a row up to today; yesterday still counts while today is not done. */
export function streak(days: string[], today = new Date()): number {
  const done = new Set(days);
  const at = new Date(today);
  if (!done.has(dayKey(at))) at.setDate(at.getDate() - 1);
  let count = 0;
  while (done.has(dayKey(at))) {
    count++;
    at.setDate(at.getDate() - 1);
  }
  return count;
}
