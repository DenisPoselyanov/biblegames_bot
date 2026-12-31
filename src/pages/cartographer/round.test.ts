import { describe, expect, it } from 'vitest';
import { mapTaskPayload } from '../../../contracts/schemas/lessonBlocks';
import { PLACES } from '../../components/maps/gazetteer';
import { EVENT_PLACES, makeRound, tappable, type Scope } from './round';

/** Repeatable randomness, so a failing round can be looked at. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const rounds = (['all', 'old', 'new'] as Scope[]).flatMap((scope) =>
  Array.from({ length: 60 }, (_, i) => ({ scope, blocks: makeRound(scope, String(i), dice(i + 1)) })),
);
const tasks = rounds.flatMap(({ blocks }) => blocks.map((b) => mapTaskPayload.parse(b.payload)));

describe('cartographer rounds', () => {
  it('always has eight tasks of all three kinds', () => {
    for (const { blocks } of rounds) {
      expect(blocks).toHaveLength(8);
      expect(new Set(blocks.map((b) => b.payload.kind))).toEqual(new Set(['find', 'route', 'event']));
      expect(new Set(blocks.map((b) => b.id)).size).toBe(8);
    }
  });

  it('keeps every point apart from the others, so a tap is never ambiguous', () => {
    for (const t of tasks) {
      const ids = t.kind === 'find' ? [t.target, ...t.decoys] : t.kind === 'route' ? t.stops : [t.place];
      expect(tappable(ids, t.view), `${t.view}: ${ids}`).toBe(true);
    }
  });

  it('never asks for a place whose spot is argued about', () => {
    for (const t of tasks) if (t.kind === 'find') expect(['certain', 'probable']).toContain(PLACES[t.target].certainty);
  });

  it('does not ask the same place twice in a round', () => {
    for (const { blocks } of rounds) {
      const asked = blocks.map((b) => mapTaskPayload.parse(b.payload)).flatMap((t) => (t.kind === 'find' ? t.target : t.kind === 'event' ? t.place : []));
      expect(new Set(asked).size).toBe(asked.length);
    }
  });

  it('has one true answer among different ones, and none of them names a place', () => {
    for (const t of tasks) {
      if (t.kind !== 'event') continue;
      expect(new Set(t.options).size).toBe(3);
      expect(t.options[t.correctIndex]).toBe(PLACES[t.place].about);
    }
    for (const id of EVENT_PLACES) expect(PLACES[id]?.about, id).not.toContain('{');
  });

  it('takes the wrong answers from the same Testament', () => {
    const old = rounds.filter((r) => r.scope === 'old').flatMap((r) => r.blocks.map((b) => mapTaskPayload.parse(b.payload)));
    for (const t of old) if (t.kind === 'event') expect(t.options.join(' ')).not.toMatch(/Павл|Петр/);
  });

  it('keeps to the chosen Testament', () => {
    const periods = (scope: Scope) => new Set(rounds.filter((r) => r.scope === scope).flatMap((r) => r.blocks.map((b) => b.payload.period)));
    for (const p of periods('new')) expect(['jesus', 'paul', 'early-church']).toContain(p);
    for (const p of periods('old')) expect(['jesus', 'paul', 'early-church', 'intertestamental']).not.toContain(p);
  });
});
