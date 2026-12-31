/**
 * Put the journey lessons (`data/lessons/journey-*.draft.json`) into Content
 * Studio as DRAFTS (docs/CONTENT_TOOLING.md). Nothing here publishes a lesson: a
 * person approves and publishes each one in Studio.
 *
 *   npm run content:seed-journey                      # dry run: validate + print
 *   npm run content:seed-journey -- --apply           # write drafts (needs DATABASE_URL)
 *   npm run content:seed-journey -- --apply --publish-structure
 *   npm run content:seed-journey -- --apply --plan journey-second-chance   # one cycle only
 *
 * The plan, modules and objectives are drafts too. `--publish-structure` shows a
 * plan in the Learn hub; it refuses until every lesson of that plan is published.
 */
import type { LearningRepositories } from '../../server/domains/learning/repository';
import { validateLessonRevision } from '../../server/domains/learning/revisionValidation';
import type { ValidationFindingRepository } from '../../server/domains/shared/validationFindingsRepository';
import { type JourneyCycle, loadJourneyCycles } from '../dev/journeyCycles';

export async function seedJourneyDrafts(
  repos: LearningRepositories,
  findings: ValidationFindingRepository,
  { plan, modules, rows }: JourneyCycle,
  options: { publishStructure?: boolean } = {},
) {
  const live = await Promise.all(rows.map((r) => repos.lessonRevisions.getPublished(r.lesson.lessonId)));
  if (options.publishStructure) {
    const waiting = rows.filter((_, i) => !live[i]).map((r) => r.lesson.lessonId);
    if (waiting.length) throw new Error(`Not published in Studio yet: ${waiting.join(', ')}`);
  }
  // Without the option an already published structure keeps its status.
  const known = await repos.plans.getById(plan.id);
  const status = options.publishStructure || known?.status === 'published' ? 'published' : 'draft';

  await repos.plans.upsert({ ...plan, status });
  for (const [position, item] of modules.entries()) {
    await repos.modules.upsert({ ...item, position, planId: plan.id, status, source: 'authored' });
  }
  let created = 0;
  for (const [position, { lesson, goal, testament, position: modulePosition }] of rows.entries()) {
    await repos.objectives.upsert({
      id: lesson.objectiveId, title: goal, planId: plan.id, position, status, source: 'authored', testament,
    });
    const outcome = await repos.lessonRevisions.appendRevision({
      ...lesson, status: 'draft', source: 'authored', createdBy: `seed:${plan.id}`,
    });
    // The publish gate refuses a revision that was never checked.
    await validateLessonRevision({ findings }, outcome.revision);
    if (outcome.kind === 'created') created += 1;
    // Publishing in Studio does not know the order inside a module; keep the published wording.
    const shown = live[position];
    if (shown) {
      await repos.lessons.upsert({
        id: shown.lessonId, planId: shown.planId, moduleId: shown.moduleId, objectiveId: shown.objectiveId,
        title: shown.title, description: shown.description, position: modulePosition, status: 'published', source: shown.source,
      });
    }
  }
  return { status, created, unchanged: rows.length - created };
}

async function main(): Promise<void> {
  const only = process.argv.includes('--plan') ? process.argv[process.argv.indexOf('--plan') + 1] : null;
  const cycles = loadJourneyCycles().filter((c) => !only || c.plan.id === only);
  if (cycles.length === 0) throw new Error(`No such plan: ${only}`);
  for (const { plan, rows } of cycles) console.log(`«${plan.title}» (${plan.id}): ${rows.length} valid lessons.`);
  if (!process.argv.includes('--apply')) {
    console.log('[dry] Pass --apply (with DATABASE_URL) to write the drafts.');
    return;
  }
  const { getPool, isDatabaseConfigured } = await import('../../server/db/pgPool');
  if (!isDatabaseConfigured()) throw new Error('DATABASE_URL is required for --apply.');
  const { createDatabase } = await import('../../server/infrastructure/database/client');
  const { createSqlLearningRepositories } = await import('../../server/infrastructure/database/repositories/learning');
  const { createSqlValidationFindingRepository } = await import('../../server/infrastructure/database/repositories/validationFindings');
  const pool = await getPool();
  try {
    const db = createDatabase(pool);
    for (const cycle of cycles) {
      try {
        const r = await seedJourneyDrafts(createSqlLearningRepositories(db), createSqlValidationFindingRepository(db), cycle, {
          publishStructure: process.argv.includes('--publish-structure'),
        });
        console.log(`${cycle.plan.id}: ${r.created} created, ${r.unchanged} unchanged. Plan: ${r.status}.`);
      } catch (err) {
        // One unfinished cycle does not hold back the others.
        console.error(`${cycle.plan.id}: ${(err as Error).message}`);
        process.exitCode = 1;
      }
    }
    console.log('Review and publish in Content Studio → Черга.');
  } finally {
    await pool.end();
  }
}

// Run only when executed directly, not when imported by a test.
if (process.argv[1] && /seed-journey-lessons\.ts$/.test(process.argv[1].replace(/\\/g, '/'))) {
  main().catch((err: unknown) => {
    console.error((err as Error).message);
    process.exit(1);
  });
}
