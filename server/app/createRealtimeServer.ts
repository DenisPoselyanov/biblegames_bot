/**
 * Realtime (Socket.IO) composition (Phase 2 §4, §15).
 *
 * Extracted from `server/index.ts` so the realtime layer can be built and
 * exercised without a listening port. This is still the *legacy* Kahoot wiring —
 * `realtimeGatewayV2` (WS3) replaces the ad-hoc handlers with the typed
 * `RealtimeEvent` envelope, a room gateway and a clock service. For now it is
 * only relocated and made injectable.
 */

import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { KahootCreatePayload, KahootJoinPayload, KahootRoomSettings } from '../../src/types/kahoot';
import type { ServerConfig } from '../config/env';
import { installSocketAuth, socketIsAuthenticated } from '../auth/socket';
import { allowSocketEvent } from '../lib/socketRateLimit';
import { friendAction } from '../../contracts/api/friends';
import { duelAction } from '../../contracts/api/duels';
import { THEMES } from '../../src/data/themes';
import { createCompetition } from '../services/competitionService';
import { createFriendService, SocialError } from '../services/friendService';
import { createDuelService } from '../services/duelService';
import { pickKahootQuestions } from '../services/questionService';
import { sqlFriends } from '../infrastructure/database/repositories/friends';
import { identityFor } from '../domains/learning/experience';
import { createSqlLearningRepositories } from '../infrastructure/database/repositories/learning';
import { createSqlQualityRepositories } from '../infrastructure/database/repositories/quality';
import type { AppDeps } from '../app';
import { RoomManager } from '../roomManager';
import { saveKahootSession } from '../kahootSessions';
import { systemClock } from '../realtime/clock';
import { createRoomEventGateway, type RoomEventGateway } from '../realtime/roomEventGateway';

export interface RealtimeServer {
  io: Server;
  rooms: RoomManager;
  /** Present only when `realtimeGatewayV2` is enabled. */
  gateway: RoomEventGateway | null;
  close: () => Promise<void>;
}

function ackUnauthorized(ack?: (res: unknown) => void): void {
  ack?.({ ok: false, error: 'unauthorized' });
}

function ackRateLimited(ack?: (res: unknown) => void): void {
  ack?.({ ok: false, error: 'rate_limited' });
}

export function createRealtimeServer(httpServer: HttpServer, config: ServerConfig, database?: AppDeps['database']): RealtimeServer {
  const learning = database && createSqlLearningRepositories(database);
  const sessions = learning?.lessonSessions;
  const accounts = database && sqlFriends(database);
  const competition = database && createCompetition(database);
  const quality = database && createSqlQualityRepositories(database);
  async function roomIdentity(ownerId: string) {
    if (!sessions) return { ownerId };
    try {
      const count = await sessions.countDistinctCompleted(ownerId);
      const account = await accounts?.account(ownerId);
      return { ownerId, journey: identityFor(count), profileId: account?.id, alias: account?.settings.alias };
    } catch {
      // A temporary learning outage must not prevent joining a game.
      return { ownerId };
    }
  }
  const io = new Server(httpServer, {
    cors: { origin: config.clientOrigins, methods: ['GET', 'POST'] },
  });

  installSocketAuth(io, config);

  // Realtime gateway v2 (§15) — typed envelope + per-room sequence + server time.
  const gateway: RoomEventGateway | null = config.realtimeGatewayV2
    ? createRoomEventGateway(io, systemClock)
    : null;

  const rooms = new RoomManager(
    (code, state) => {
      // With v2 on, the envelope is the single delivery path — the updated
      // client applies it and nothing else subscribes to the raw events.
      if (!state) {
        if (gateway) {
          gateway.emit(code, 'room_closed', { code });
          gateway.drop(code);
        } else {
          io.to(code).emit('room_closed');
        }
        return;
      }
      if (gateway) gateway.emit(code, 'room_state', state);
      else io.to(code).emit('room_state', state);
    },
    (roomCode) => {
      const result = rooms.gameResult(roomCode);
      if (result) void competition?.gameFinished(result).catch(() => undefined);
      const exported = rooms.exportSession(roomCode);
      if (exported) saveKahootSession(exported);
    },
  );

  const friends = accounts && learning && createFriendService(accounts, learning,
    (code, owner, recipient) => rooms.openLobby(code, owner, recipient),
    (owner, event) => {
      const target = io.to('social:' + owner);
      target.emit('friends_updated');
      if (event === 'invite' || event === 'request' || event === 'accept') target.emit('friend_notice', event);
    }, competition, async (owner, target) => {
      await quality!.reports.create({ entityType: 'player', entityId: target.id, reporterUserId: owner,
        category: 'offensive', comment: target.settings.alias });
    });

  const duels = database && accounts && createDuelService(database, accounts,
    (themeId, count) => pickKahootQuestions(themeId ? [themeId] : THEMES.map(theme => theme.id), count),
    (owner, event) => {
      const target = io.to('social:' + owner);
      target.emit('friends_updated');
      if (event) target.emit('friend_notice', event);
    }, competition);

  io.on('connection', (socket) => {
    const principal = socket.data.principal;
    if (principal && friends) {
      socket.join('social:' + principal.userId);
      socket.on('friends', async (input: unknown, ack?: (response: unknown) => void) => {
        if (typeof ack !== 'function') return;
        const parsed = friendAction.safeParse(input);
        if (!parsed.success) return ack({ ok: false, error: 'Перевірте дані профілю.' });
        const event = ['list', 'view', 'rating'].includes(parsed.data.type) ? 'social_read' : 'friends';
        if (!(await allowSocketEvent(socket, event, config.rateLimitDisabled))) return ackRateLimited(ack);
        try {
          ack({ ok: true, result: await friends.perform(principal.userId, parsed.data, principal.displayName) });
        } catch (e) {
          ack({ ok: false, error: e instanceof SocialError ? e.message : 'Не вдалося оновити дані.' });
        }
      });
    }

    if (principal && duels) {
      socket.on('duels', async (input: unknown, ack?: (response: unknown) => void) => {
        if (typeof ack !== 'function') return;
        const parsed = duelAction.safeParse(input);
        if (!parsed.success) return ack({ ok: false, error: 'Перевірте дані дуелі.' });
        if (!(await allowSocketEvent(socket, 'duels', config.rateLimitDisabled))) return ackRateLimited(ack);
        try {
          ack({ ok: true, result: await duels.perform(principal.userId, parsed.data) });
        } catch (e) {
          ack({ ok: false, error: e instanceof SocialError ? e.message : 'Не вдалося оновити дуель.' });
        }
      });
    }

    socket.on('create_room', async (payload: KahootCreatePayload, ack?: (res: unknown) => void) => {
      if (!socketIsAuthenticated(socket)) return ackUnauthorized(ack);
      if (!(await allowSocketEvent(socket, 'create_room', config.rateLimitDisabled)))
        return ackRateLimited(ack);
      try {
        const hostName = payload.showJourney ? 'Ведучий' : principal?.displayName ?? payload.hostName;
        const hostTelegramId = principal?.telegramUserId ?? payload.hostTelegramId;
        if (!principal) return ackUnauthorized(ack);
        const identity = payload.showJourney === true
          ? await roomIdentity(principal.userId) : { ownerId: principal.userId };
        if (!socket.connected) return;
        const state = rooms.createRoom(socket.id, ('alias' in identity && identity.alias) || hostName, payload.settings, hostTelegramId, identity);
        socket.join(state.code);
        ack?.({ ok: true, state });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });

    socket.on('join_room', async (payload: KahootJoinPayload, ack?: (res: unknown) => void) => {
      if (!socketIsAuthenticated(socket)) return ackUnauthorized(ack);
      if (!(await allowSocketEvent(socket, 'join_room', config.rateLimitDisabled)))
        return ackRateLimited(ack);
      try {
        if (!principal) return ackUnauthorized(ack);
        const identity = payload.showJourney === true
          ? await roomIdentity(principal.userId) : { ownerId: principal.userId };
        if (!socket.connected) return;
        const state = rooms.joinRoom(payload.code, socket.id, payload.playerName, payload.customField, identity);
        if (payload.showJourney) void friends?.joined(principal.userId, state.code).catch(() => undefined);
        socket.join(state.code);
        ack?.({ ok: true, state });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });

    socket.on('rejoin_room', (payload: KahootJoinPayload, ack?: (res: unknown) => void) => {
      if (!socketIsAuthenticated(socket)) return ackUnauthorized(ack);
      try {
        const state = rooms.rejoinRoom(payload.code, socket.id, payload.playerName, principal?.userId);
        socket.join(state.code);
        ack?.({ ok: true, state });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });

    socket.on('join_as_display', (payload: { code: string }, ack?: (res: unknown) => void) => {
      if (!socketIsAuthenticated(socket)) return ackUnauthorized(ack);
      try {
        const state = rooms.joinAsDisplay(payload.code, socket.id);
        socket.join(state.code.toUpperCase());
        ack?.({ ok: true, state });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });

    socket.on('update_settings', (settings: Partial<KahootRoomSettings>, ack?: (res: unknown) => void) => {
      if (!socketIsAuthenticated(socket)) return ackUnauthorized(ack);
      try {
        const state = rooms.updateSettings(socket.id, settings);
        ack?.({ ok: true, state });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });

    socket.on('start_game', (_payload: unknown, ack?: (res: unknown) => void) => {
      if (!socketIsAuthenticated(socket)) return ackUnauthorized(ack);
      void rooms
        .startGame(socket.id)
        .then((state) => ack?.({ ok: true, state }))
        .catch((e: Error) => ack?.({ ok: false, error: e.message }));
    });

    socket.on('submit_answer', async (payload: { optionIndex: number }, ack?: (res: unknown) => void) => {
      if (!socketIsAuthenticated(socket)) return ackUnauthorized(ack);
      if (!(await allowSocketEvent(socket, 'submit_answer', config.rateLimitDisabled)))
        return ackRateLimited(ack);
      try {
        const optionIndex = Number(payload?.optionIndex);
        const state = rooms.submitAnswer(socket.id, optionIndex);
        ack?.({ ok: true, state });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });

    socket.on('advance_phase', (_payload: unknown, ack?: (res: unknown) => void) => {
      if (!socketIsAuthenticated(socket)) return ackUnauthorized(ack);
      try {
        const state = rooms.advancePhase(socket.id);
        ack?.({ ok: true, state });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });

    socket.on(
      'resync_room',
      (payload: { code?: string; lastSequence?: number }, ack?: (res: unknown) => void) => {
        if (!socketIsAuthenticated(socket)) return ackUnauthorized(ack);
        if (!gateway) {
          // v2 disabled — nothing to resync against; the client falls back to
          // its stored `room_state`.
          ack?.({ ok: true, event: null, missed: false });
          return;
        }
        const code = String(payload?.code ?? '').toUpperCase();
        const lastSequence = Number.isFinite(payload?.lastSequence)
          ? Number(payload?.lastSequence)
          : -1;
        const event = gateway.latest(code);
        const current = gateway.sequenceOf(code);
        ack?.({ ok: true, event, missed: current > lastSequence });
      },
    );

    socket.on('leave_room', () => {
      const { code } = rooms.leaveRoom(socket.id);
      if (code) socket.leave(code);
    });

    socket.on('disconnect', () => {
      rooms.handleDisconnect(socket.id);
    });
  });

  return {
    io,
    rooms,
    gateway,
    close: () =>
      new Promise<void>((resolve) => {
        io.close(() => resolve());
      }),
  };
}
