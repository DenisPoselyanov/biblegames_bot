import { z } from 'zod';

/** Weekly friend competition: the rules both sides read. See docs/FRIEND_RATINGS.md. */
export const nominations = {
  lessons: { title: 'Учень', cup: 'Кубок учня', motif: 'scroll', honor: 'Книжник', max: 700,
    rule: '100 за кожен уперше завершений урок' },
  practice: { title: 'Знавець', cup: 'Кубок знавця', motif: 'lamp', honor: 'Знавець', max: 300,
    rule: '10 за правильну відповідь у практиці, одне питання раз на тиждень' },
  days: { title: 'Постійність', cup: 'Кубок постійності', motif: 'fire', honor: 'Невтомний', max: 140,
    rule: '20 за кожен день із зарахованою дією' },
  games: { title: 'Суперник', cup: 'Кубок суперника', motif: 'cairn', honor: 'Чемпіон', max: 300,
    rule: '10 за спільну гру з другом і 30 / 20 / 10 за 1 / 2 / 3 місце, до трьох ігор на добу' },
  total: { title: 'Загальний залік', cup: 'Кубок тижня', motif: 'compass', honor: null, max: 1440,
    rule: 'Сума чотирьох номінацій' },
} as const;
export const nominationIds = ['total', 'lessons', 'practice', 'days', 'games'] as const;
export const nomination = z.enum(nominationIds);
export type Nomination = z.infer<typeof nomination>;

export const places = ['Золото', 'Срібло', 'Бронза'] as const;
export const SERIES = [1, 5, 15] as const;
export const HONOR_GOLDS = 5;
export const SHOWCASE_SIZE = 4;

export const trophy = z.object({
  category: nomination,
  place: z.number().int().min(1).max(3),
  count: z.number().int().positive(),
}).strict();
export type Trophy = z.infer<typeof trophy>;

/** `cup-games-1` is a weekly cup, `series-games-5` a badge for five golds. */
export const awardId = z.string().max(40).regex(/^(cup|series)-[a-z]+-\d+$/);

export interface Award { id: string; title: string; detail: string; motif: string }

export function awardsFrom(trophies: Trophy[]): Award[] {
  return trophies.flatMap(({ category, place, count }) => {
    const { cup, title, motif } = nominations[category];
    const earned: Award[] = [{ id: `cup-${category}-${place}`, motif,
      title: `${cup} · ${places[place - 1]}`, detail: `×${count}` }];
    if (place === 1) {
      for (const need of SERIES.filter(need => need > 1 && count >= need)) {
        earned.push({ id: `series-${category}-${need}`, motif,
          title: `${title} · ${need} золотих`, detail: 'Відзнака за серію' });
      }
    }
    return earned;
  });
}

export function honorsFrom(trophies: Trophy[]) {
  return trophies.flatMap(t => {
    const title = nominations[t.category].honor;
    return t.place === 1 && t.count >= HONOR_GOLDS && title ? [title] : [];
  });
}

const points = z.number().int().nonnegative();
export const scores = z.object({
  total: points, lessons: points, practice: points, days: points, games: points,
}).strict();
export type Scores = z.infer<typeof scores>;

export const ratingView = z.object({
  week: z.string(),
  endsAt: z.number(),
  compete: z.boolean(),
  rows: z.array(z.object({ id: z.string().uuid(), alias: z.string(), self: z.boolean(), scores }).strict()),
  trophies: z.array(trophy),
  showcase: z.array(awardId),
  honor: z.string().nullable(),
}).strict();
export type RatingView = z.infer<typeof ratingView>;
