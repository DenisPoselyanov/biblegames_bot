import { afterEach, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import { roomEventEnvelope } from '../../../contracts/events/realtime';
import { loadConfig } from '../../config/env';
import { createHttpServer, type HttpServerBundle } from '../../app/createHttpServer';
import { createMemoryStore } from '../helpers/memoryStore';

import { createTestDatabase, type TestDatabase } from '../../infrastructure/database/testing';
import { createSqlLearningRepositories } from '../../infrastructure/database/repositories/learning';
import { seedJourneyPilot, loadJourneyPilot } from '../../../scripts/dev/journeyPilot';

interface Harness {
  tdb?: TestDatabase;
  bundle: HttpServerBundle;
  url: string;
  clients: ClientSocket[];
}
const harnesses: Harness[] = [];

afterEach(async () => {
  for (const h of harnesses.splice(0)) {
    for (const c of h.clients) c.close();
    await h.bundle.close();
    await h.tdb?.close();
  }
});

async function start(env: Record<string, string>, tdb?: TestDatabase): Promise<Harness> {
  const { config } = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'development', ...env });
  const bundle = createHttpServer({ config, database: tdb?.db, dbStore: createMemoryStore() });
  await new Promise<void>((resolve) => bundle.httpServer.listen(0, resolve));
  const port = (bundle.httpServer.address() as { port: number }).port;
  const h: Harness = { bundle, tdb, url: `http://localhost:${port}`, clients: [] };
  harnesses.push(h);
  return h;
}

function connect(h: Harness, userId: string): Promise<ClientSocket> {
  const socket = ioClient(h.url, {
    auth: { userId, displayName: `U${userId}` },
    transports: ['websocket'],
    reconnection: false,
  });
  h.clients.push(socket);
  return new Promise((resolve, reject) => {
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
}

const settings = {
  themeIds: ['genesis'],
  questionCount: 3,
  timePerQuestion: 20,
  difficulty: 'youth' as const,
  flowMode: 'manual' as const,
  scoringMode: 'classic' as const,
  thinkTimeSec: 0,
  hostParticipates: false,
};

describe('realtime gateway v2 (Phase 2 §15)', () => {
  it('requires mutual friendship, limits disclosure, and binds invitations to a live lobby', async () => {
    const db = await createTestDatabase();
    const h = await start({ REALTIME_GATEWAY_V2: 'true' }, db);
    const a = await connect(h, 'owner-1');
    const b = await connect(h, 'owner-2');
    const act = (client: ClientSocket, type: string, extra: Record<string, unknown> = {}) =>
      client.timeout(3000).emitWithAck('friends', { type, ...extra });
    const aId = (await act(a, 'list')).result.id;
    const bId = (await act(b, 'list')).result.id;
    const created = await a.emitWithAck('create_room', { hostName: 'A', settings, showJourney: true });
    const code = created.state.code;
    expect(created.state.players[0].profileId).toBe(aId);
    expect(created.state.players[0].name).not.toContain('owner-1');
    const look = { background: 'lake', sky: 'polar', air: 'aurora', event: 'quiet',
      traveler: 'cartographer', frame: 'gold-orbit', badge: 'compass' };
    const publish = (event: string) => act(a, 'settings', {
      settings: { alias: 'Дослідник', visibility: 'friends', look: { ...look, event } },
    });
    expect((await publish('open')).ok).toBe(false);
    expect((await publish('quiet')).ok).toBe(true);
    const view = () => act(b, 'view', { id: aId });
    const basic = (await view()).result;
    expect(basic.look).toBeNull();
    expect(JSON.stringify(basic)).not.toContain('owner-1');
    expect((await act(b, 'request', { id: bId })).ok).toBe(false);
    expect((await act(a, 'invite', { id: bId, code })).ok).toBe(false);
    expect((await act(b, 'request', { id: aId })).ok).toBe(true);
    expect((await act(b, 'accept', { id: aId })).ok).toBe(false);
    expect((await act(a, 'list')).result.contacts[0].relation).toBe('incoming');
    expect((await act(a, 'accept', { id: bId })).ok).toBe(true);
    expect((await view()).result).toMatchObject({ relation: 'friends', look });
    const anotherDevice = await connect(h, 'owner-2');
    const saved = await act(anotherDevice, 'list');
    expect(saved.result.id).toBe(bId);
    expect(saved.result.contacts[0]).toMatchObject({ id: aId, relation: 'friends', alias: 'Дослідник' });
    expect((await act(a, 'settings', { settings: { alias: 'Дослідник', visibility: 'basic', look: null } })).ok).toBe(true);
    expect((await view()).result.look).toBeNull();
    expect((await publish('quiet')).ok).toBe(true);
    expect((await act(b, 'invite', { id: aId, code })).ok).toBe(false);
    expect((await act(a, 'invite', { id: bId, code })).ok).toBe(true);
    expect((await view()).result.invitation).toMatchObject({ incoming: true, code });
    expect((await act(b, 'revoke', { id: aId })).ok).toBe(false);
    await act(a, 'revoke', { id: bId });
    expect((await view()).result.invitation).toBeNull();
    await act(a, 'invite', { id: bId, code });
    await b.emitWithAck('join_room', { code, playerName: 'B', showJourney: true });
    expect((await view()).result.invitation).toBeNull();
    expect((await act(a, 'invite', { id: bId, code })).ok).toBe(false);
    await act(a, 'remove', { id: bId });
    expect((await view()).result.look).toBeNull();
    await act(a, 'block', { id: bId });
    expect((await view()).ok).toBe(false);
    expect((await act(b, 'request', { id: aId })).ok).toBe(false);
    expect((await act(b, 'list')).result.contacts).toEqual([]);
    await act(a, 'unblock', { id: bId });
    expect((await view()).result.relation).toBe('none');
    const crossed = await Promise.all([act(a, 'request', { id: bId }), act(b, 'request', { id: aId })]);
    expect(crossed.filter(reply => reply.ok)).toHaveLength(1);
    const incoming = (await view()).result.relation === 'incoming';
    await act(b, incoming ? 'decline' : 'cancel', { id: aId });
    expect((await view()).result.relation).toBe('none');
  }, 20_000);

  it('shows server titles only for participants sharing them and protects identity on rejoin', async () => {
    const db = await createTestDatabase();
    const h = await start({ REALTIME_GATEWAY_V2: 'true' }, db);
    const repos = createSqlLearningRepositories(db.db);
    await seedJourneyPilot(repos);
    for (const { lesson } of loadJourneyPilot()) {
      const session = await repos.lessonSessions.start({
        id: 'session-' + lesson.lessonId, lessonId: lesson.lessonId, userId: 'reader',
        planId: lesson.planId, moduleId: lesson.moduleId, contentRevision: new Date().toISOString(),
      });
      await repos.lessonSessions.complete(session.id);
    }
    const host = await connect(h, 'host');
    const reader = await connect(h, 'reader');
    const created = await host.emitWithAck('create_room', { hostName: 'Host', settings, showJourney: true });
    const code = created.state.code;
    const payload = { code, playerName: 'Friend', showJourney: true, journey: { title: 'Fake', level: 99 } };
    const joined = await reader.emitWithAck('join_room', payload);
    expect(joined.state.players[0].journey).toEqual({ level: 1, title: 'Подорожній' });
    expect(joined.state.players[1].journey).toEqual({ level: 7, title: 'Дослідник' });
    expect(joined.state.players[1]).not.toHaveProperty('ownerId');
    const other = await connect(h, 'other');
    expect((await other.emitWithAck('rejoin_room', payload)).ok).toBe(false);
    const hidden = await other.emitWithAck('join_room', { code, playerName: 'Other' });
    expect(hidden.state.players[2].journey).toBeUndefined();
    const same = await connect(h, 'reader');
    const restored = await same.emitWithAck('rejoin_room', payload);
    expect(restored.state.players.find((p: { name: string }) => p.name === 'Friend').journey.level).toBe(7);
  });

  it('broadcasts a typed RealtimeEvent envelope and answers resync_room', async () => {
    const h = await start({ REALTIME_GATEWAY_V2: 'true' });
    const host = await connect(h, '1');

    const events: unknown[] = [];
    host.on('room_event', (e) => events.push(e));

    const created = (await host.emitWithAck('create_room', {
      hostName: 'Host',
      settings,
    })) as { ok: true; state: { code: string } };
    expect(created.ok).toBe(true);
    const code = created.state.code;

    // The socket joins the room inside the create handler, so it may miss the
    // very first envelope (the ack carries that state). A subsequent state
    // change is delivered as an envelope.
    await host.emitWithAck('update_settings', { questionCount: 5 });
    await new Promise((r) => setTimeout(r, 50));
    expect(events.length).toBeGreaterThan(0);
    const envelope = roomEventEnvelope.parse(events[events.length - 1]);
    expect(envelope.type).toBe('room_state');
    expect(envelope.sequence).toBeGreaterThanOrEqual(1);
    expect(envelope.roomId).toBe(code);

    // A client that is fully caught up is told it missed nothing.
    const caughtUp = await host.emitWithAck('resync_room', {
      code,
      lastSequence: envelope.sequence,
    });
    expect(caughtUp).toMatchObject({ ok: true, missed: false });

    // A client that fell behind gets missed:true plus the current envelope.
    const behind = (await host.emitWithAck('resync_room', { code, lastSequence: -1 })) as {
      ok: true;
      missed: boolean;
      event: { sequence: number } | null;
    };
    expect(behind.missed).toBe(true);
    expect(behind.event?.sequence).toBe(envelope.sequence);
  });

  it('does not emit room_event when the flag is off', async () => {
    const h = await start({});
    const host = await connect(h, '1');
    const events: unknown[] = [];
    host.on('room_event', (e) => events.push(e));

    await host.emitWithAck('create_room', { hostName: 'Host', settings });
    await new Promise((r) => setTimeout(r, 50));
    expect(events).toEqual([]);

    const resync = await host.emitWithAck('resync_room', { code: 'ABCDEF', lastSequence: -1 });
    expect(resync).toMatchObject({ ok: true, event: null, missed: false });
  });
});
