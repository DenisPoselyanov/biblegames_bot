/**
 * The Bible map gazetteer (docs/BIBLE_MAPS.md §4.3): the shape of data/maps/.
 * Published ids are never renamed or reused — lessons point at them.
 */
import { z } from 'zod';

const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
export const mapCertainty = z.enum(['certain', 'probable', 'disputed', 'unknown']);

export const mapPlaceSchema = z
  .object({
    at: lonLat.optional(),
    kind: z.enum(['city', 'mountain', 'region', 'water', 'river', 'site']),
    certainty: mapCertainty,
    names: z.object({ UBIO: z.string().min(1), HOM: z.string().min(1).optional(), UTT: z.string().min(1).optional() }),
    modern: z.string().min(1).optional(),
    about: z.string().min(1),
    doubt: z.string().min(1).optional(),
    verses: z.array(z.string().min(1)).min(1),
    source: z.string().min(1),
  })
  .refine((p) => (p.certainty !== 'probable' && p.certainty !== 'disputed') || p.doubt !== undefined, {
    message: 'a probable or disputed place needs "doubt"',
    path: ['doubt'],
  })
  .refine((p) => (p.certainty === 'unknown') === (p.at === undefined), {
    message: 'only an unknown place has no coordinates',
    path: ['at'],
  });

export const mapRouteSchema = z.object({
  period: z.string().min(1),
  /** `told` — where one was sent; `taken` — where one went. Colour and legend, not dashes. */
  role: z.enum(['told', 'taken']),
  label: z.string().min(1),
  legs: z
    .array(
      z.object({
        /** `crossing` — on foot through the sea (Exodus 14); drawn like a land leg. */
        mode: z.enum(['land', 'sea', 'crossing']),
        certainty: mapCertainty,
        /** Place ids and helper points; the curve is computed by the client. */
        through: z.array(z.union([z.string().min(1), lonLat])).min(2),
      }),
    )
    .min(1),
  verses: z.array(z.string().min(1)).min(1),
  source: z.string().min(1),
});

export const mapPeriodSchema = z.object({
  order: z.number().int().positive(),
  title: z.string().min(1),
  years: z.string().min(1),
  /** Shown under a map of this period: what the realms do and do not claim. */
  note: z.string().min(1).optional(),
  realms: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      labelAt: lonLat,
      sheet: z.string().min(1),
      area: z.array(lonLat).min(3),
      source: z.string().min(1),
    }),
  ),
});

export const mapViewSchema = z.object({
  sheet: z.string().min(1),
  /** west, south, east, north */
  box: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  /** Width / height of the frame. */
  aspect: z.number().positive(),
  /** Where the full screen opens, filled from top to bottom; without it, on the whole frame. */
  openAt: lonLat.optional(),
  /** The realms of the period shown here; without it, all that lie on the sheet. */
  realms: z.array(z.string().min(1)).optional(),
  /** Rivers the sheet keeps apart, drawn in this view; a step may light them up. */
  rivers: z.array(z.string().min(1)).optional(),
  texts: z.array(z.object({ kind: z.enum(['sea', 'water']), name: z.string().min(1), at: lonLat })),
});

export const mapPlacesSchema = z.record(z.string(), mapPlaceSchema);
export const mapRoutesSchema = z.record(z.string(), mapRouteSchema);
export const mapPeriodsSchema = z.record(z.string(), mapPeriodSchema);
export const mapViewsSchema = z.record(z.string(), mapViewSchema);

export type MapPlaceEntry = z.infer<typeof mapPlaceSchema>;
export type MapRouteEntry = z.infer<typeof mapRouteSchema>;
export type MapPeriodEntry = z.infer<typeof mapPeriodSchema>;
export type MapViewEntry = z.infer<typeof mapViewSchema>;
