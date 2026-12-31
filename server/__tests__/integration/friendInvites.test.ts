import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { FriendAction, FriendInbox, PlayerCard } from '../../../contracts/api/friends';
import { friendInbox, playerCard } from '../../../contracts/api/friends';
import { createApp } from '../../app';
import { createMemoryAuditLog } from '../../audit';
import { RoleRegistry } from '../../authz/roleRegistry';
import { loadConfig } from '../../config/env';
import { createTestDatabase, type TestDatabase } from '../../infrastructure/database/testing';
import { sqlFriends } from '../../infrastructure/database/repositories/friends';
import { createSqlLearningRepositories } from '../../infrastructure/database/repositories/learning';
import { createSqlQualityRepositories } from '../../infrastructure/database/repositories/quality';
import { createFriendService, LINK_DAYS, MAX_REQUESTS } from '../../services/friendService';
import { createMemoryStore } from '../helpers/memoryStore';

let tdb: TestDatabase | undefined;
afterEach(async () => { vi.useRealTimers(); await tdb?.close(); tdb = undefined; });

async function setup() {
  tdb = await createTestDatabase();
  const store = sqlFriends(tdb.db);
  const { reports } = createSqlQualityRepositories(tdb.db);
  const service = createFriendService(store, createSqlLearningRepositories(tdb.db), () => undefined, () => undefined, undefined,
    async (owner, target) => {
      await reports.create({ entityType: 'player', entityId: target.id, reporterUserId: owner, category: 'offensive', comment: target.settings.alias });
    });
  const act = (owner: string, action: FriendAction) => service.perform(owner, action, 'Telegram ' + owner);
  const inbox = async (owner: string, action: FriendAction = { type: 'list' }) => friendInbox.parse(await act(owner, action)) as FriendInbox;
  const card = async (owner: string, action: FriendAction) => playerCard.parse(await act(owner, action)) as PlayerCard;
  return { db: tdb, store, act, inbox, card };
}

describe('friend invite links', () => {
  it('shows the host, asks for confirmation and forgets the Telegram names afterwards', async () => {
    const { act, inbox, card } = await setup();
    const { link } = (await inbox('host', { type: 'link' })).settings;
    expect((await inbox('host', { type: 'link' })).settings.link).toEqual(link);
    expect(JSON.stringify(link)).not.toContain('"host"');
    const code = link!.code;

    expect(await card('guest', { type: 'meet', code })).toMatchObject({ relation: 'none', name: 'Telegram host' });
    await expect(act('host', { type: 'join', code })).rejects.toThrow('ваше запрошення');
    const sent = await inbox('guest', { type: 'join', code });
    expect(sent.contacts).toMatchObject([{ relation: 'outgoing' }]);
    expect(sent.contacts[0].name).toBeUndefined();
    await expect(act('guest', { type: 'join', code })).rejects.toThrow('Стан заявки');

    const [request] = (await inbox('host')).contacts;
    expect(request).toMatchObject({ relation: 'incoming', name: 'Telegram guest' });
    const [friend] = (await inbox('host', { type: 'accept', id: request.id })).contacts;
    expect(friend.relation).toBe('friends');
    expect(friend.name).toBeUndefined();
    expect((await card('guest', { type: 'meet', code })).name).toBeUndefined();
    // Several people may use one link.
    expect((await inbox('second', { type: 'join', code })).contacts[0].relation).toBe('outgoing');
  });

  it('stops working when revoked, expired or blocked', async () => {
    const { act, inbox } = await setup();
    const code = (await inbox('host', { type: 'link' })).settings.link!.code;
    const guest = (await inbox('guest')).id;
    await inbox('host', { type: 'block', id: guest });
    await expect(act('guest', { type: 'meet', code })).rejects.toThrow('Профіль недоступний');
    await expect(act('guest', { type: 'join', code })).rejects.toThrow('Профіль недоступний');
    expect((await inbox('host', { type: 'unlink' })).settings.link).toBeNull();
    await expect(act('other', { type: 'meet', code })).rejects.toThrow('вже не діє');

    const next = (await inbox('host', { type: 'link' })).settings.link!.code;
    expect(next).not.toBe(code);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + LINK_DAYS * 86_400_000 + 1000 });
    await expect(act('other', { type: 'meet', code: next })).rejects.toThrow('вже не діє');
  });

  it('limits pending requests and refuses rude nicknames', async () => {
    const { act, inbox } = await setup();
    for (let i = 0; i < MAX_REQUESTS; i++) {
      await act('eager', { type: 'request', id: (await inbox('p' + i)).id });
    }
    const code = (await inbox('host', { type: 'link' })).settings.link!.code;
    await expect(act('eager', { type: 'join', code })).rejects.toThrow('Забагато');
    await expect(act('eager', { type: 'settings', settings: { alias: 'Сука', visibility: 'basic', look: null } }))
      .rejects.toThrow('інший псевдонім');
    // Saving the card keeps the link.
    const saved = await inbox('host', { type: 'settings', settings: { alias: 'Дослідник', visibility: 'basic', look: null } });
    expect(saved.settings.link?.code).toBe(code);
  });

  it('brings a complaint to Studio, where resolving it resets the nickname', async () => {
    const { db, store, act, inbox } = await setup();
    const bad = await inbox('bad', { type: 'settings', settings: { alias: 'Образа', visibility: 'basic', look: null } });
    await act('guest', { type: 'report', id: bad.id });
    await act('guest', { type: 'report', id: bad.id });
    const { config } = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'development' });
    const app = createApp({ config, database: db.db, dbStore: createMemoryStore(), auditLog: createMemoryAuditLog(),
      quality: createSqlQualityRepositories(db.db),
      roleRegistry: new RoleRegistry([{ userId: 'reviewer-1', roles: ['content_reviewer'] }]) });
    const base = '/api/v1/studio/quality/reports';
    const list = await request(app).get(base).set('x-user-id', 'reviewer-1').expect(200);
    expect(list.body.groups).toMatchObject([{ entityType: 'player', entityId: bad.id, title: 'Образа', openCount: 1 }]);
    await request(app).post(`${base}/player/${bad.id}/resolve`).set('x-user-id', 'reviewer-1').send({ status: 'resolved' }).expect(200);
    expect((await store.find(bad.id))?.settings.alias).toBe('Мандрівник ' + bad.id.slice(0, 6));
  });
});
