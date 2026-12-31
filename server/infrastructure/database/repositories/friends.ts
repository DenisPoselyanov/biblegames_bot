import { eq, inArray, or, sql } from 'drizzle-orm';
import { edgeKey, newAccount, type FriendStore } from '../../../services/friendService';
import type { Database } from '../client';
import { socialAccounts as people, socialEdges as edges } from '../schema/social';

export function sqlFriends(db: Database): FriendStore {
  return {
    async account(owner) {
      const [existing] = await db.select().from(people).where(eq(people.owner, owner));
      if (existing) return existing;
      const [created] = await db.insert(people).values(newAccount(owner))
        .onConflictDoNothing({ target: people.owner }).returning();
      if (created) return created;
      const [concurrent] = await db.select().from(people).where(eq(people.owner, owner));
      return concurrent;
    },
    async find(id) {
      const [row] = await db.select().from(people).where(eq(people.id, id));
      return row;
    },
    async byLink(code) {
      const [row] = await db.select().from(people).where(sql`${people.settings}->'link'->>'code' = ${code}`);
      return row;
    },
    async save(id, settings) {
      await db.update(people).set({ settings, updatedAt: sql`now()` }).where(eq(people.id, id));
    },
    async contacts(id) {
      const rows = await db.select().from(edges).where(or(eq(edges.from, id), eq(edges.to, id)));
      if (!rows.length) return [];
      const ids = rows.map(row => row.from === id ? row.to : row.from);
      const players = await db.select().from(people).where(inArray(people.id, ids));
      const byId = new Map(players.map(p => [p.id, p]));
      return rows.map((edge, i) => ({ edge, account: byId.get(ids[i])! }));
    },
    async edge(id, other) {
      const [row] = await db.select().from(edges).where(eq(edges.key, edgeKey(id, other)));
      return row;
    },
    async change(id, other, update) {
      const key = edgeKey(id, other);
      await db.transaction(async tx => {
        // Also serializes competing first requests, when there is no row to lock yet.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('social'), hashtext(${key}))`);
        const [previous] = await tx.select().from(edges).where(eq(edges.key, key));
        const next = update(previous);
        if (!next) {
          await tx.delete(edges).where(eq(edges.key, key));
          return;
        }
        const values = { from: next.from, to: next.to, status: next.status, invite: next.invite ?? null };
        await tx.insert(edges).values({ ...values, key })
          .onConflictDoUpdate({ target: edges.key, set: { ...values, updatedAt: sql`now()` } });
      });
    },
  };
}
