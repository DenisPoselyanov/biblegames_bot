/**
 * `npm run lesson:sandbox` — a local player API with the showcase plan «Йона»
 * already published, for walking through a real lesson in the Mini App without
 * touching production data (Phase 4.5 WS1 lesson audit).
 *
 * - In-process pglite database (same helper the integration tests use),
 *   migrated from scratch on every start and gone when the process stops.
 * - Seeds `data/lessons/showcase-jonah.json` through the real Phase 4 lifecycle
 *   (draft revisions → publish), so the lesson goes through the same
 *   `/api/v1/learning/*` path players hit in production.
 * - AUTH_MODE=development: the client's dev identity is `guest`.
 *
 * Pass --journey for the isolated preview of every journey cycle instead (with demo friends
 * and a finished rating week).
 * Start the web app separately with VITE_API_BASE_URL=http://localhost:3001.
 */
import { loadConfig } from '../../server/config/env';
import { createHttpServer } from '../../server/app/createHttpServer';
import { createMemoryAuditLog } from '../../server/audit';
import { createMemoryIdempotencyStore } from '../../server/lib/idempotency';
import { createMemoryMigrationStore } from '../../server/migration/migrationStore';
import { createMemoryStore } from '../../server/__tests__/helpers/memoryStore';
import { createTestDatabase } from '../../server/infrastructure/database/testing';
import { createSqlLearningRepositories } from '../../server/infrastructure/database/repositories/learning';
import { loadJourneyCycles } from './journeyCycles';
import { seedJourneyPilot } from './journeyPilot';
import { seedRatingDemo } from './ratingDemo';
import { seedShowcase } from '../content/seed-showcase-lessons';

const PORT = Number(process.env.SANDBOX_PORT ?? 3001);

async function main(): Promise<void> {
  // Never reach a real database from the sandbox, whatever the shell exports.
  delete process.env.DATABASE_URL;
  const { config } = loadConfig({
    ...process.env,
    NODE_ENV: 'development',
    AUTH_MODE: 'development',
    DATABASE_URL: '',
    CLIENT_ORIGINS: process.env.CLIENT_ORIGINS ?? 'http://localhost:5173,http://localhost:5199,http://127.0.0.1:5173',
  });

  const tdb = await createTestDatabase();
  const repos = createSqlLearningRepositories(tdb.db);
  if (process.argv.includes('--journey')) {
    const cycles = loadJourneyCycles();
    for (const cycle of cycles) await seedJourneyPilot(repos, cycle);
    await seedRatingDemo(tdb.db);
    console.log(`Loaded ${cycles.flatMap((c) => c.rows).length} journey previews and demo friends in memory.`);
  } else {
    for (const file of ['showcase-jonah.json', 'premium-jonah.json', 'components-gallery.json']) {
      const seeded = await seedShowcase(repos, { publishStructure: true, file });
      for (const revisionId of seeded.lessonRevisionIds) {
        await repos.lessonRevisions.publishRevision(revisionId);
      }
      console.log(`Published ${seeded.lessonRevisionIds.length} lessons from ${file}.`);
    }
  }

  const { httpServer } = createHttpServer({
    config,
    database: tdb.db,
    dbStore: createMemoryStore(),
    idempotency: createMemoryIdempotencyStore(),
    migrationStore: createMemoryMigrationStore(),
    auditLog: createMemoryAuditLog(),
  });
  httpServer.listen(PORT, () => {
    console.log(`Lesson sandbox API on http://localhost:${PORT} (pglite in-memory, user "guest")`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
