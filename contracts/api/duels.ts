import { z } from 'zod';

/**
 * A duel between two friends: the same ten questions, each plays when they can
 * (docs/SOCIAL_INTERACTIONS.md §3). The rival's answers and score leave the
 * server only after both have played.
 */
export const DUEL_QUESTIONS = 10;
export const DUEL_HOURS = 48;

const id = z.string().uuid();
export const duelAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('list') }).strict(),
  /** `themeId: null` — random questions. Returns the unfinished duel if there is one. */
  z.object({ type: z.literal('start'), rivalId: id, themeId: z.string().min(1).max(60).nullable() }).strict(),
  z.object({ type: z.literal('open'), id }).strict(),
  z.object({ type: z.literal('answer'), id, index: z.number().int().min(0).max(DUEL_QUESTIONS - 1),
    choice: z.number().int().min(0).max(9) }).strict(),
  /** The challenger cancels, the rival refuses; possible until the rival starts. */
  z.object({ type: z.literal('drop'), id }).strict(),
]);
export type DuelAction = z.infer<typeof duelAction>;

export const duelState = z.enum(['play', 'wait', 'won', 'lost', 'draw', 'expired']);
export type DuelState = z.infer<typeof duelState>;

const score = z.number().int().min(0).max(DUEL_QUESTIONS);
export const duelSummary = z.object({
  id, rivalId: id, alias: z.string(), themeId: z.string().nullable(), state: duelState,
  /** True for the player who started the duel. */
  mine: z.boolean(),
  answered: score,
  /** Own score once all ten are answered; the rival's only when both have played. */
  score: score.nullable(), rivalScore: score.nullable(),
  /** When the rival's time ends; null until the challenger has played. */
  expires: z.number().nullable(),
  droppable: z.boolean(),
}).strict();
export type DuelSummary = z.infer<typeof duelSummary>;

/** Answered questions carry the verdict; the last one may still be open. */
export const duelQuestion = z.object({
  text: z.string(), options: z.array(z.string()),
  choice: z.number().int().optional(), correctIndex: z.number().int().optional(),
  explanation: z.string().optional(), reference: z.string().optional(),
  rivalChoice: z.number().int().optional(),
}).strict();
export type DuelQuestion = z.infer<typeof duelQuestion>;

export const duelTally = z.object({ rivalId: id, won: z.number().int(), lost: z.number().int(), drawn: z.number().int() }).strict();
export type DuelTally = z.infer<typeof duelTally>;
export const duelView = duelSummary.extend({ questions: z.array(duelQuestion), tally: duelTally }).strict();
export type DuelView = z.infer<typeof duelView>;
export const duelList = z.object({ duels: z.array(duelSummary), tallies: z.array(duelTally) }).strict();
export type DuelList = z.infer<typeof duelList>;
export const duelReply = z.union([
  z.object({ ok: z.literal(false), error: z.string() }),
  z.object({ ok: z.literal(true), result: z.union([duelList, duelView]) }),
]);
