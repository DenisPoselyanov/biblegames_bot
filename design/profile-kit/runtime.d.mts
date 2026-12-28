export type ArtSlot = 'background' | 'sky' | 'air' | 'event' | 'traveler' | 'frame';
export type Recipe = Record<ArtSlot | 'badge', string>;
export const choices: Record<keyof Recipe, Record<string, string>>;
export const art: {
  compose(recipe: Recipe): {cover: string; animated?: string; avatar: string; frame: string; badge: string};
  thumbnail(slot: ArtSlot, id: string, recipe: Recipe): string;
  badge(id: string): string;
};
export function trophy(motif: string, options?: { place?: number; series?: number; ribbon?: boolean }): string;
export function coin(place: number): string;
