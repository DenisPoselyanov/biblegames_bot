/**
 * The cycles of the journey (docs/JOURNEY_LESSONS.md) after the pilot: one file
 * per cycle in data/lessons/, tasks listed in the order the reader meets them.
 */
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { LESSON_BLOCK_PAYLOAD_SCHEMAS, scripturePayload } from '../../contracts/schemas/lessonBlocks';
import { runLessonQualityChecks } from '../../server/domains/learning/qualityChecks';
import type { LessonRevisionBlock } from '../../server/domains/learning/types';
import { journeyModules, journeyPlan, loadJourneyPilot } from './journeyPilot';

export interface JourneyCycle {
  plan: { id: string; title: string; description: string; themeId: string; testament: 'old_testament' | 'new_testament' | null; source: 'authored' };
  modules: { id: string; title: string; description: string }[];
  rows: ReturnType<typeof loadJourneyPilot>;
}

const TASKS = [
  'question', 'true_false', 'order_events', 'match_pairs', 'spot_error', 'scenario', 'reveal', 'timeline', 'map', 'map_task',
] as const;

const text = z.string().trim().min(1);
const testament = z.enum(['old_testament', 'new_testament']);
const cycleFile = z.object({
  plan: z.object({ id: text.regex(/^journey-[a-z-]+$/), title: text, description: text, themeId: text, testament: testament.nullable() }).strict(),
  modules: z.array(z.object({ id: text.regex(/^journey-[a-z0-9-]+$/), title: text, description: text, testament }).strict()).min(1),
  lessons: z.array(z.object({
    id: text.regex(/^lesson_journey-[a-z]+-[a-z]+$/), module: text, title: text, reference: text,
    references: scripturePayload.shape.reading.unwrap().shape.references,
    opening: text, prompt: text, retelling: text,
    academy: z.object({ term: text, detail: text }).strict(),
    tasks: z.array(z.object({ blockType: z.enum(TASKS), payload: z.record(z.string(), z.unknown()) }).strict()).min(2).max(4),
    summary: text, reflection: text, next: text,
  }).strict()).min(1),
}).strict();

function loadCycle(file: string): JourneyCycle {
  const url = new URL(`../../data/lessons/${file}`, import.meta.url);
  const { plan, modules, lessons } = cycleFile.parse(JSON.parse(readFileSync(url, 'utf8')));
  if (new Set(lessons.map((l) => l.id)).size !== lessons.length) throw Error(`${file}: duplicate lesson ID`);
  const rows = lessons.map((row) => {
    const module = modules.find((m) => m.id === row.module);
    if (!module) throw Error(`${row.id}: unknown module ${row.module}`);
    const block = (blockType: LessonRevisionBlock['blockType'], payload: Record<string, unknown>): LessonRevisionBlock =>
      ({ id: `${row.id}-${blockType}`, blockType, schemaVersion: 1, payload });
    const lesson = {
      lessonId: row.id, title: row.title, description: row.reference, planId: plan.id, moduleId: module.id,
      objectiveId: `${row.id}-goal`,
      blocks: [
        block('text', { text: row.opening }),
        block('scripture', scripturePayload.parse({
          reference: row.reference, translation: 'Редакційний переказ', text: row.retelling,
          isParaphrase: true, reading: { prompt: row.prompt, academy: row.academy, references: row.references },
        })),
        // `parse` also drops a misspelled key, so the stored payload is what the reader draws.
        ...row.tasks.map((t) => block(t.blockType, LESSON_BLOCK_PAYLOAD_SCHEMAS[t.blockType].parse(t.payload) as Record<string, unknown>)),
        block('summary', { text: row.summary }),
        block('reflection', { prompt: row.reflection }),
        block('next_step', { text: row.next }),
      ],
    };
    const findings = runLessonQualityChecks(lesson);
    if (findings.length) throw Error(JSON.stringify(findings));
    const position = lessons.filter((l) => l.module === row.module).indexOf(row);
    return { lesson, position, goal: row.prompt, testament: module.testament };
  });
  return {
    plan: { ...plan, source: 'authored' },
    modules: modules.map(({ id, title, description }) => ({ id, title, description })),
    rows,
  };
}

/** Every cycle that has lessons, in the order of the overview. */
export function loadJourneyCycles(): JourneyCycle[] {
  return [
    { plan: journeyPlan, modules: journeyModules, rows: loadJourneyPilot() },
    loadCycle('journey-who-is-this.draft.json'),
    loadCycle('journey-beginning.draft.json'),
    loadCycle('journey-name-and-promise.draft.json'),
  ];
}
