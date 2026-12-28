import { z } from 'zod';

export const journeyTitles = [
  { level: 1, title: 'Подорожній' },
  { level: 3, title: 'Мандрівник' },
  { level: 5, title: 'Слідопит' },
  { level: 7, title: 'Дослідник' },
  { level: 10, title: 'Знавець стежок' },
  { level: 15, title: 'Картограф' },
  { level: 20, title: 'Літописець' },
  { level: 25, title: 'Провідник' },
  { level: 35, title: 'Хранитель карт' },
  { level: 50, title: 'Хранитель стежок' },
  { level: 75, title: 'Майстер мандрів' },
  { level: 100, title: 'Легенда стежок' },
] as const;

export function titleForLevel(level: number) {
  return journeyTitles.reduce<(typeof journeyTitles)[number]>((current, entry) =>
    entry.level <= level ? entry : current, journeyTitles[0]).title;
}

// Only these fields may travel with a participant in a shared room.
export const journeyIdentity = z.object({
  level: z.number().int().positive(),
  title: z.string().min(1),
}).strict();
export type JourneyIdentity = z.infer<typeof journeyIdentity>;
