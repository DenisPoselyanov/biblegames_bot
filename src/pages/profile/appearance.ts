import { choices, type Recipe } from '../../../design/profile-kit/runtime.mjs';
import { ACHIEVEMENTS, type AchievementId } from '../../data/achievements';

export const motifs: Record<AchievementId, string> = {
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
    const pin = ACHIEVEMENTS.find(a => a.id === value.pin)?.id ?? '';
    return { recipe, shopAvatar: value.shopAvatar !== false, pin };
  } catch {
    return initial;
  }
}

export function showcase(unlocked: string[], pin: string) {
  const earned = ACHIEVEMENTS.filter(a => unlocked.includes(a.id));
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
