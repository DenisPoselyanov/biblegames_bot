import { titleForLevel, type JourneyIdentity } from '../../../contracts/schemas/journeyTitle';
import type { CosmeticUnlock, LessonExperience } from '../../../contracts/api/learning';

export const LESSON_XP = 100;
export const threshold = (level: number) => 5 * (level - 1) * (level + 18);

// Stable catalog identifiers. Unlisted items belong to the starting set.
function track(slot: CosmeticUnlock['slot'], levels: Record<string, number>): CosmeticUnlock[] {
  return Object.entries(levels).map(([id, level]) => ({ slot, id, level }));
}

const unlocks = [
  ...track('background', { river: 2, forest: 3, hills: 4, dunes: 5, oasis: 6, city: 7,
    gorge: 8, vineyard: 9, cedars: 11, portico: 13, terraces: 16, islands: 20,
    gate: 28, falls: 35, road: 45 }),
  ...track('sky', { dusk: 2, night: 4, violet: 6, apricot: 8, indigo: 12, sage: 18, coral: 30 }),
  ...track('traveler', { sailor: 3, elder: 5, guide: 7, weaver: 10, seeker: 14,
    scholar: 19, keeper: 24, messenger: 40 }),
  ...track('air', { stars: 3 }),
  ...track('frame', { 'gold-rays': 2, 'gold-laurel': 5, 'gold-crown': 10,
    'jade-rays': 4, 'jade-laurel': 8, 'jade-crown': 15, 'sky-rays': 6,
    'sky-laurel': 12, 'sky-crown': 21, 'iris-orbit': 7, 'iris-rays': 11,
    'iris-laurel': 17, 'iris-crown': 32, 'rose-orbit': 9, 'rose-rays': 22,
    'rose-laurel': 38, 'rose-crown': 48 }),
  ...track('event', { solo: 10, choir: 25, open: 50 }),
].sort((a, b) => a.level - b.level);

export function identityFor(completed: number): JourneyIdentity {
  const xp = completed * LESSON_XP;
  let level = 1;
  while (threshold(level + 1) <= xp) level++;
  return { level, title: titleForLevel(level) };
}

export function experienceFor(completed: number): LessonExperience {
  const { level, title } = identityFor(completed);
  return { completed, xp: completed * LESSON_XP, level, title, floor: threshold(level), next: threshold(level + 1), unlocks };
}
