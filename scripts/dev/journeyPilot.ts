import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { imagePayload, mapPayload, mapTaskPayload, matchPairsPayload, orderEventsPayload, questionPayload, scripturePayload } from '../../contracts/schemas/lessonBlocks';
import type { LearningRepositories } from '../../server/domains/learning/repository';
import { runLessonQualityChecks } from '../../server/domains/learning/qualityChecks';
import type { LessonRevisionBlock } from '../../server/domains/learning/types';
import type { JourneyCycle } from './journeyCycles';

const text = z.string().trim().min(1);
const entry = z.object({
  id: text.regex(/^lesson_journey-(jonah|luke)-[a-z]+$/),
  title: text, reference: text, references: scripturePayload.shape.reading.unwrap().shape.references, opening: text, prompt: text, retelling: text,
  image: imagePayload.optional(),
  order: orderEventsPayload.optional(),
  map: mapPayload.optional(),
  mapTask: mapTaskPayload.optional(),
  pairs: matchPairsPayload.optional(),
  academy: z.object({ term: text, detail: text }),
  question: questionPayload.extend({ correctIndex: z.number().int().nonnegative(), explanation: text })
    .refine(q => q.correctIndex < q.options.length && new Set(q.options).size === q.options.length),
  summary: text, reflection: text, next: text,
}).strict();

const planId = 'journey-second-chance';
export const journeyPlan = {
  id: planId, title: 'Хто заслуговує на другий шанс?', themeId: 'prophets', testament: null,
  description: 'Від саду до міста · Частина 1. Почни з Йони або відкрий Луки 15.',
  source: 'authored' as const,
};
export const journeyModules = [
  { id: 'journey-jonah', title: 'Йона', description: 'Чому пророк тікає? · 5 уроків' },
  { id: 'journey-luke-15', title: 'Луки 15', description: 'Хто погодиться радіти? · 3 уроки' },
];

export function loadJourneyPilot() {
  const file = new URL('../../data/lessons/journey-second-chance.draft.json', import.meta.url);
  const rows = z.array(entry).length(8).parse(JSON.parse(readFileSync(file, 'utf8')));
  if (new Set(rows.map(r => r.id)).size !== rows.length) throw Error('Duplicate lesson ID');
  return rows.map((row, index) => {
    const jonah = row.id.startsWith('lesson_journey-jonah-');
    if (jonah !== (index < 5)) throw Error('Unexpected pilot order');
    const moduleId = journeyModules[jonah ? 0 : 1].id;
    const block = (blockType: LessonRevisionBlock['blockType'], payload: Record<string, unknown>): LessonRevisionBlock =>
      ({ id: row.id + '-' + blockType, blockType, schemaVersion: 1, payload });
    const blocks = [
      ...(row.image ? [block('image', row.image)] : []),
      block('text', { text: row.opening }),
      block('scripture', scripturePayload.parse({
        reference: row.reference, translation: 'Редакційний переказ', text: row.retelling,
        isParaphrase: true, reading: { prompt: row.prompt, academy: row.academy, references: row.references },
      })),
      ...(row.order ? [block('order_events', row.order)] : []),
      // After the order task: the map tells the same events and would give the answer away.
      ...(row.map ? [block('map', row.map)] : []),
      ...(row.mapTask ? [block('map_task', row.mapTask)] : []),
      ...(row.pairs ? [block('match_pairs', row.pairs)] : []),
      block('question', row.question),
      block('summary', { text: row.summary }),
      block('reflection', { prompt: row.reflection }),
      block('next_step', { text: row.next }),
    ];
    const lesson = {
      lessonId: row.id, title: row.title, description: row.references ? 'Йона 1 від вірша 7 до кінця розділу' : row.reference, planId, moduleId,
      objectiveId: row.id + '-goal', blocks,
    };
    const findings = runLessonQualityChecks(lesson);
    if (findings.length) throw Error(JSON.stringify(findings));
    return { lesson, position: jonah ? index : index - 5, goal: row.prompt,
      testament: jonah ? 'old_testament' as const : 'new_testament' as const };
  });
}

// Fixture for an isolated in-memory sandbox only: it publishes. The real database gets drafts from scripts/content/seed-journey-lessons.ts.
export async function seedJourneyPilot(
  repos: LearningRepositories,
  { plan, modules, rows } = { plan: journeyPlan, modules: journeyModules, rows: loadJourneyPilot() } as JourneyCycle,
) {
  await repos.plans.upsert({ ...plan, status: 'published' });
  for (const [position, item] of modules.entries()) {
    await repos.modules.upsert({ ...item, position, planId: plan.id, status: 'published', source: 'authored' });
  }
  for (const [i, { lesson, position, goal, testament }] of rows.entries()) {
    await repos.objectives.upsert({ id: lesson.objectiveId, title: goal, planId: plan.id, position: i,
      status: 'published', source: 'authored', testament });
    const { lessonId, blocks, ...fields } = lesson;
    await repos.lessons.upsert({ ...fields, id: lessonId, position, status: 'draft', source: 'authored' });
    const draft = await repos.lessonRevisions.appendRevision({
      ...fields, blocks, lessonId, status: 'draft', source: 'authored', createdBy: 'sandbox:journey',
    });
    await repos.lessonRevisions.publishRevision(draft.revision.id);
  }
}
