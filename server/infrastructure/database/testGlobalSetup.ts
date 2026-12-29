/**
 * Migrates one database at the start of a test run and saves it for
 * `createTestDatabase()`. Made anew every run, so it cannot fall behind the
 * migrations.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTestDatabase, SNAPSHOT_ENV } from './testing';

export default async function setup() {
  const folder = await mkdtemp(join(tmpdir(), 'bg-testdb-'));
  const migrated = await createTestDatabase({ fromMigrations: true });
  const dump = await migrated.client.dumpDataDir('none');
  await migrated.close();
  const file = join(folder, 'migrated.tar');
  await writeFile(file, Buffer.from(await dump.arrayBuffer()));
  process.env[SNAPSHOT_ENV] = file;
  return () => rm(folder, { recursive: true, force: true });
}
