import { sqlFriends } from '../../server/infrastructure/database/repositories/friends';
import { createSqlLearningRepositories } from '../../server/infrastructure/database/repositories/learning';
import type { Database } from '../../server/infrastructure/database/client';
import { createCompetition } from '../../server/services/competitionService';
import { createFriendService } from '../../server/services/friendService';

// In-memory sandbox only: "guest" and three friends with a finished week behind them.
const FRIENDS = [
  { owner: 'demo-anna', alias: 'Анна', lastWeek: 4, thisWeek: 3 },
  { owner: 'demo-marko', alias: 'Марко', lastWeek: 2, thisWeek: 1 },
  { owner: 'demo-solomiia', alias: 'Соломія', lastWeek: 1, thisWeek: 0 },
];

export async function seedRatingDemo(db: Database) {
  const store = sqlFriends(db);
  let now = new Date(Date.now() - 7 * 86_400_000);
  const competition = createCompetition(db, () => now);
  const service = createFriendService(store, createSqlLearningRepositories(db),
    () => undefined, () => undefined, competition);
  const me = await store.account('guest');
  await service.perform('guest', { type: 'compete', on: true });
  for (const friend of FRIENDS) {
    const account = await store.account(friend.owner);
    await store.save(account.id, { ...account.settings, alias: friend.alias, compete: true });
    await service.perform('guest', { type: 'request', id: account.id });
    await service.perform(friend.owner, { type: 'accept', id: me.id });
  }
  const play = async (owner: string, count: number) => {
    for (let i = 0; i < count; i++) {
      await competition.lessonCompleted(owner, 'demo-' + i);
      await competition.correctAnswer(owner, 'demo-' + i);
    }
  };
  await play('guest', 5);
  for (const friend of FRIENDS) await play(friend.owner, friend.lastWeek);
  now = new Date();
  await play('guest', 2);
  for (const friend of FRIENDS) await play(friend.owner, friend.thisWeek);
}
