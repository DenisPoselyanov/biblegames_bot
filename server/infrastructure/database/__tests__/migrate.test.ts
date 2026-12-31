import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { getTableName, is, sql } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLES } from '../../../authz/roles';
import { createTestDatabase, type TestDatabase } from '../testing';
import { isMissingMigrationState } from '../migrate';
import { schema } from '../schema';

const migrationsFolder = resolve(dirname(fileURLToPath(import.meta.url)), '../../../migrations');

describe('migration framework (§18.1)', () => {
  let tdb: TestDatabase;

  beforeAll(async () => {
    // The real migrations, not the run's snapshot of them.
    tdb = await createTestDatabase({ fromMigrations: true });
  });
  afterAll(async () => {
    await tdb.close();
  });

  it('creates every table the Drizzle schema declares', async () => {
    const expected = new Set(
      Object.values(schema)
        .filter((t) => is(t, PgTable))
        .map((t) => getTableName(t as PgTable)),
    );
    const { rows } = await tdb.raw.execute<{ table_name: string }>(
      sql`select table_name from information_schema.tables where table_schema = 'public'`,
    );
    const actual = new Set(rows.map((r) => r.table_name));
    for (const name of expected) expect(actual, `missing table ${name}`).toContain(name);
  });

  it('opens each other test database from a snapshot of the same, isolated', async () => {
    const tables = sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`;
    const [one, two] = await Promise.all([createTestDatabase(), createTestDatabase()]);
    expect((await one.raw.execute(tables)).rows).toEqual((await tdb.raw.execute(tables)).rows);
    await one.raw.execute(sql`delete from roles`);
    expect((await two.raw.execute(sql`select key from roles`)).rows).toHaveLength(ROLES.length);
    await Promise.all([one.close(), two.close()]);
  });

  it('leaves no public table open to the Supabase Data API', async () => {
    // A new table needs `ENABLE ROW LEVEL SECURITY` in its own migration (see 0017).
    const { rows } = await tdb.raw.execute<{ relname: string }>(
      sql`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity`,
    );
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it('0017 takes the public roles away from tables that hold data and keeps the owner working', async () => {
    const db = await createTestDatabase({ fromMigrations: true });
    await db.client.exec(`create role anon; create role authenticated; grant usage on schema public to anon;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      create table later (id int); insert into later values (1); grant all on all tables in schema public to anon;`);
    const read = async (role: string, table: string) => {
      await db.client.exec(`set role ${role}`);
      try { return (await db.client.query(`select * from ${table}`)).rows.length; } finally { await db.client.exec('reset role'); }
    };
    expect(await read('anon', 'later')).toBe(1);
    await db.client.exec('begin');
    await db.client.exec(readFileSync(resolve(migrationsFolder, '0017_close_public_access.sql'), 'utf8'));
    await db.client.exec('commit');
    await expect(read('anon', 'later')).rejects.toThrow(/permission denied/);
    await expect(read('anon', 'roles')).rejects.toThrow(/permission denied/);
    await db.client.exec('create table after_it (id int)');
    await expect(read('anon', 'after_it')).rejects.toThrow(/permission denied/);

    // The server is the owner but no superuser: it must still read and write.
    await db.client.exec(`create role app_owner; grant all on schema public to app_owner;
      alter table later owner to app_owner; set role app_owner; insert into later values (2);`);
    expect((await db.client.query('select * from later')).rows).toHaveLength(2);
    await db.close();
  });

  it('records the run in the drizzle journal table', async () => {
    const { rows } = await tdb.raw.execute<{ hash: string }>(
      sql`select hash from drizzle.__drizzle_migrations order by id`,
    );
    const journal = JSON.parse(
      readFileSync(resolve(migrationsFolder, 'meta/_journal.json'), 'utf8'),
    ) as { entries: unknown[] };
    expect(rows.length).toBe(journal.entries.length);
  });

  it('seeds the roles table to match server/authz/roles.ts ROLES', async () => {
    const { rows } = await tdb.raw.execute<{ key: string }>(sql`select key from roles order by key`);
    expect(rows.map((r) => r.key).sort()).toEqual([...ROLES].sort());
  });

  it('is a no-op on re-run (safe rerun policy)', async () => {
    const { migrate } = await import('drizzle-orm/pglite/migrator');
    const before = await tdb.raw.execute<{ n: string }>(
      sql`select count(*)::text as n from drizzle.__drizzle_migrations`,
    );
    await migrate(tdb.raw, { migrationsFolder });
    const after = await tdb.raw.execute<{ n: string }>(
      sql`select count(*)::text as n from drizzle.__drizzle_migrations`,
    );
    expect(after.rows[0]?.n).toBe(before.rows[0]?.n);
  });

  it('treats only "state not created yet" errors as a clean first run', () => {
    expect(isMissingMigrationState({ code: '42P01' })).toBe(true); // undefined_table
    expect(isMissingMigrationState({ code: '3F000' })).toBe(true); // invalid_schema_name
    expect(isMissingMigrationState({ code: '57P01' })).toBe(false); // admin_shutdown
    expect(isMissingMigrationState(new Error('ECONNREFUSED'))).toBe(false);
    expect(isMissingMigrationState(null)).toBe(false);
  });

  it('the adopt migration survives running against an already-populated database', async () => {
    // Simulate a Phase 1 database created from server/db/schema.sql: a second
    // fresh pglite where we apply schema.sql first, then the migration.
    const populated = await createTestDatabase({ fromMigrations: true });
    try {
      // createTestDatabase already migrated it; re-applying the raw SQL must not throw
      // because every statement is IF NOT EXISTS.
      const rawSql = readFileSync(resolve(migrationsFolder, '0000_violet_dagger.sql'), 'utf8')
        .split('--> statement-breakpoint')
        .map((s) => s.replace(/^--.*$/gm, '').trim())
        .filter(Boolean);
      for (const stmt of rawSql) {
        await populated.raw.execute(sql.raw(stmt));
      }
    } finally {
      await populated.close();
    }
  });
});
