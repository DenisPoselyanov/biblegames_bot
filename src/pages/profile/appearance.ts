import type { LessonExperience } from '../../../contracts/api/learning';
import { choices, type Recipe } from '../../../design/profile-kit/runtime.mjs';
import { ACHIEVEMENTS, type AchievementId } from '../../data/achievements';

const journeyAwards = [
  { id: 'first-step', title: 'Перший крок', description: 'Завершіть будь-який урок циклу «Другий шанс».' },
  { id: 'jonah', title: 'Йона', description: 'Пройдіть усі п’ять уроків книги Йони.' },
  { id: 'second-chance', title: 'Другий шанс', description: 'Завершіть усі вісім уроків про Йону й притчі Ісуса.' },
] as const;
export const awards = [...journeyAwards, ...ACHIEVEMENTS];
export const motifs: Record<AchievementId | typeof journeyAwards[number]['id'], string> = {
  'first-step': 'milestone', jonah: 'fish', 'second-chance': 'dove',
  'biblical-millionaire': 'codex', 'iron-shield': 'cairn', 'flawless-level': 'lamp',
  aesthete: 'lilies', cartographer: 'map', 'streak-7': 'fire', 'review-master': 'scroll',
  'mastery-expert': 'compass',
};

export type Appearance = { recipe: Recipe; shopAvatar: boolean; pin: string };
export const initial: Appearance = {
  recipe: { background: 'lake', sky: 'polar', air: 'aurora', event: 'quiet',
    traveler: 'cartographer', frame: 'gold-orbit', badge: 'compass' },
  shopAvatar: true,
  pin: '',
};

export function parseAppearance(raw: string | null): Appearance {
  if (!raw) return initial;
  try {
    const value = JSON.parse(raw);
    const recipe = { ...initial.recipe };
    for (const slot of Object.keys(recipe) as (keyof Recipe)[]) {
      const id = value.recipe[slot];
      if (typeof id !== 'string' || !Object.hasOwn(choices[slot], id)) return initial;
      recipe[slot] = id;
    }
    const pin = awards.find(a => a.id === value.pin)?.id ?? '';
    return { recipe, shopAvatar: value.shopAvatar !== false, pin };
  } catch {
    return initial;
  }
}

export function showcase(unlocked: string[], pin: string) {
  const earned = awards.filter(a => unlocked.includes(a.id));
  return earned.sort((a, b) => Number(b.id === pin) - Number(a.id === pin)).slice(0, 4);
}

const key = (userId: string) => 'profile-look:v1:' + userId;
export function loadAppearance(userId: string): Appearance {
  try {
    return parseAppearance(localStorage.getItem(key(userId)));
  } catch {
    return initial;
  }
}

export function saveAppearance(userId: string, appearance: Appearance): boolean {
  try {
    localStorage.setItem(key(userId), JSON.stringify(appearance));
    return true;
  } catch {
    return false;
  }
}

export function lockedItems(recipe: Recipe, experience: LessonExperience) {
  return experience.unlocks.filter(item => item.level > experience.level && recipe[item.slot] === item.id);
}

export function availableAppearance(saved: Appearance, experience?: LessonExperience): Appearance {
  if (!experience) return { ...initial, pin: saved.pin };
  const locked = lockedItems(saved.recipe, experience);
  if (!locked.length) return saved;
  const recipe = { ...saved.recipe };
  for (const { slot } of locked) recipe[slot] = initial.recipe[slot];
  return { ...saved, recipe };
}
