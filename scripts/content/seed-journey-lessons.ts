/**
 * Put the eight journey lessons (`data/lessons/journey-second-chance.draft.json`)
 * into Content Studio as DRAFTS (docs/CONTENT_TOOLING.md). Nothing here publishes
 * a lesson: a person approves and publishes each one in Studio.
 *
 *   npm run content:seed-journey                      # dry run: validate + print
 *   npm run content:seed-journey -- --apply           # write drafts (needs DATABASE_URL)
 *   npm run content:seed-journey -- --apply --publish-structure
 *
 * The plan, modules and objectives are drafts too. `--publish-structure` shows the
 * plan in the Learn hub; it refuses until all eight lessons are published.
 */
import type { LearningRepositories } from '../../server/domains/learning/repository';
import { validateLessonRevision } from '../../server/domains/learning/revisionValidation';
import type { ValidationFindingRepository } from '../../server/domains/shared/validationFindingsRepository';
import { journeyModules, journeyPlan, loadJourneyPilot } from '../dev/journeyPilot';

export async function seedJourneyDrafts(
  repos: LearningRepositories,
  findings: ValidationFindingRepository,
  options: { publishStructure?: boolean } = {},
) {
  const rows = loadJourneyPilot();
  const live = await Promise.all(rows.map((r) => repos.lessonRevisions.getPublished(r.lesson.lessonId)));
  if (options.publishStructure) {
    const waiting = rows.filter((_, i) => !live[i]).map((r) => r.lesson.lessonId);
    if (waiting.length) throw new Error(`Not published in Studio yet: ${waiting.join(', ')}`);
  }
  // Without the option an already published structure keeps its status.
  const known = await repos.plans.getById(journeyPlan.id);
  const status = options.publishStructure || known?.status === 'published' ? 'published' : 'draft';

  await repos.plans.upsert({ ...journeyPlan, status });
  for (const [position, item] of journeyModules.entries()) {
    await repos.modules.upsert({ ...item, position, planId: journeyPlan.id, status, source: 'authored' });
  }
  let created = 0;
  for (const [position, { lesson, goal, testament, position: modulePosition }] of rows.entries()) {
    await repos.objectives.upsert({
      id: lesson.objectiveId, title: goal, planId: journeyPlan.id, position, status, source: 'authored', testament,
    });
    const outcome = await repos.lessonRevisions.appendRevision({
      ...lesson, status: 'draft', source: 'authored', createdBy: `seed:${journeyPlan.id}`,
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
  const rows = loadJourneyPilot();
  console.log(`«${journeyPlan.title}»: ${rows.length} valid lessons.`);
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
    const r = await seedJourneyDrafts(createSqlLearningRepositories(db), createSqlValidationFindingRepository(db), {
      publishStructure: process.argv.includes('--publish-structure'),
    });
    console.log(`Drafts: ${r.created} created, ${r.unchanged} unchanged. Plan: ${r.status}. Review and publish in Content Studio → Черга.`);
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
