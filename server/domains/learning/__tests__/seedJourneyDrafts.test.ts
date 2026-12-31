import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedJourneyDrafts } from '../../../../scripts/content/seed-journey-lessons';
import { createTestDatabase } from '../../../infrastructure/database/testing';
import { createSqlContentRepositories } from '../../../infrastructure/database/repositories/content';
import { createSqlLearningRepositories } from '../../../infrastructure/database/repositories/learning';
import { createSqlValidationFindingRepository } from '../../../infrastructure/database/repositories/validationFindings';
import { createContentPublicationService } from '../../../services/contentPublicationService';
import { createInMemoryScriptureEvidenceRepository } from '../../shared/inMemoryScriptureEvidence';

describe('journey lessons for Content Studio', () => {
  let tdb: Awaited<ReturnType<typeof createTestDatabase>>;
  beforeAll(async () => { tdb = await createTestDatabase(); });
  afterAll(async () => { await tdb.close(); });

  it('writes drafts only, once, and shows the plan after a person published every lesson', async () => {
    const learning = createSqlLearningRepositories(tdb.db);
    const findings = createSqlValidationFindingRepository(tdb.db);
    const first = await seedJourneyDrafts(learning, findings);
    expect(first).toEqual({ status: 'draft', created: 8, unchanged: 0 });
    expect(await seedJourneyDrafts(learning, findings)).toEqual({ status: 'draft', created: 0, unchanged: 8 });

    const drafts = await learning.lessonRevisions.listByStatus({ statuses: ['draft'] });
    expect(drafts).toHaveLength(8);
    expect(await learning.lessonRevisions.getPublished('lesson_journey-jonah-call')).toBeNull();
    expect((await learning.plans.getById('journey-second-chance'))?.status).toBe('draft');
    await expect(seedJourneyDrafts(learning, findings, { publishStructure: true })).rejects.toThrow('Not published in Studio yet');

    // The same gate the Studio uses: the checks have run and nothing blocks.
    const studio = createContentPublicationService({
      content: createSqlContentRepositories(tdb.db), learning,
      gates: { findings, scripture: createInMemoryScriptureEvidenceRepository() },
    });
    for (const draft of drafts) expect(draft.createdBy).toBe('seed:journey-second-chance');
    for (const draft of drafts) await studio.publishLessonRevision(draft.id);
    expect((await seedJourneyDrafts(learning, findings, { publishStructure: true })).status).toBe('published');
    // A later run without the option does not hide the plan again.
    expect((await seedJourneyDrafts(learning, findings)).status).toBe('published');
    const lessons = await learning.lessons.listByModule('journey-jonah');
    expect(lessons.map((l) => l.id.replace('lesson_journey-jonah-', ''))).toEqual(['call', 'crew', 'prayer', 'city', 'plant']);
  });
});
