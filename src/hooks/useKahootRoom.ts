import { useCallback, useEffect, useRef, useState } from 'react';
import { isFeatureEnabled } from '../lib/flags';
import type { KahootCreatePayload, KahootJoinPayload, KahootRoomSettings, KahootRoomState } from '../types/kahoot';
import {
  emitWithAck,
  getKahootSocket,
  onRoomClosed,
  onRoomEvent,
  onRoomState,
  resyncRoom,
  type RoomEventEnvelope,
} from '../lib/kahootSocket';

const showJourney = () => isFeatureEnabled('designSystemV2') && isFeatureEnabled('journeyProfile');

const STORAGE_KEY = 'kahoot_session';
const ROOM_STATE_KEY = 'kahoot_room_state';

interface StoredSession {
  code: string;
  playerId: string;
  isHost: boolean;
  playerName?: string;
}

function loadSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

function saveSession(session: StoredSession | null) {
  if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  else sessionStorage.removeItem(STORAGE_KEY);
}

function loadRoomState(): KahootRoomState | null {
  try {
    const raw = sessionStorage.getItem(ROOM_STATE_KEY);
    return raw ? (JSON.parse(raw) as KahootRoomState) : null;
  } catch {
    return null;
  }
}

function saveRoomState(state: KahootRoomState | null) {
  if (state) sessionStorage.setItem(ROOM_STATE_KEY, JSON.stringify(state));
  else sessionStorage.removeItem(ROOM_STATE_KEY);
}

export function useKahootRoom(options?: { displayOnly?: boolean }) {
  const displayOnly = options?.displayOnly ?? false;
  const [room, setRoom] = useState<KahootRoomState | null>(loadRoomState);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [myId, setMyId] = useState<string | null>(null);
  const [reconnected, setReconnected] = useState(false);

  // `realtimeGatewayV2`: the highest envelope sequence we have applied. Envelopes
  // arriving out of order or replayed after a reconnect are dropped; timers and
  // victory animations are driven off `room` state, so they are never restarted.
  const lastSequenceRef = useRef(-1);

  const applyEnvelope = useCallback((event: RoomEventEnvelope) => {
    if (event.sequence <= lastSequenceRef.current) return;
    lastSequenceRef.current = event.sequence;
    if (event.type === 'room_closed') {
      setRoom(null);
      saveRoomState(null);
      saveSession(null);
      return;
    }
    const state = event.payload as KahootRoomState;
    setRoom(state);
    saveRoomState(state);
    setError(null);
  }, []);

  useEffect(() => {
    const socket = getKahootSocket();

    const onConnect = () => {
      setConnected(true);
      setMyId(socket.id ?? null);

      const storedCode = loadSession()?.code ?? loadRoomState()?.code;
      if (storedCode) {
        void resyncRoom(storedCode, lastSequenceRef.current).then((res) => {
          if (res.ok && res.missed && res.event) applyEnvelope(res.event);
        });
      }

      const session = loadSession();
      if (session && !displayOnly && !reconnected) {
        setReconnected(true);
        if (session.playerName) {
          emitWithAck<{ code: string; playerName: string }, KahootRoomState>(
            'rejoin_room',
            { code: session.code, playerName: session.playerName },
          ).then((res) => {
            if (res.ok) {
              setRoom(res.state);
              saveRoomState(res.state);
              const playerId = getKahootSocket().id;
              if (playerId) {
                saveSession({
                  ...session,
                  playerId,
                  isHost: res.state.hostId === playerId,
                });
              }
            } else {
              setError(res.error);
              if (
                res.error.includes('не знайдено') ||
                res.error.includes('не знайдено в кімнаті')
              ) {
                setRoom(null);
                saveRoomState(null);
                saveSession(null);
              }
            }
          });
        }
      }
    };
    const onDisconnect = () => setConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    if (socket.connected) onConnect();

    const unsubState = onRoomState((state) => {
      setRoom(state);
      saveRoomState(state);
      setError(null);
    });
    const unsubEvent = onRoomEvent(applyEnvelope);
    const unsubClosed = onRoomClosed(() => {
      setRoom(null);
      saveRoomState(null);
      saveSession(null);
    });

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      unsubState();
      unsubEvent();
      unsubClosed();
    };
  }, [displayOnly, reconnected, applyEnvelope]);

  const createRoom = useCallback(
    async (hostName: string, settings: KahootRoomSettings, hostTelegramId?: string) => {
      setError(null);
      lastSequenceRef.current = -1; // fresh room — do not carry a stale sequence
      const res = await emitWithAck<
        KahootCreatePayload,
        KahootRoomState
      >('create_room', { hostName, settings, hostTelegramId, showJourney: showJourney() });
      if (!res.ok) {
        setError(res.error);
        return null;
      }
      setRoom(res.state);
      saveRoomState(res.state);
      const socket = getKahootSocket();
      const playerId = socket.id ?? res.state.hostId;
      if (playerId) {
        saveSession({ code: res.state.code, playerId, isHost: true, playerName: res.state.players.find(p => p.id === playerId)?.name ?? hostName });
      }
      return res.state;
    },
    [],
  );

  const joinRoom = useCallback(
    async (code: string, playerName: string, customField?: string) => {
      setError(null);
      lastSequenceRef.current = -1;
      const res = await emitWithAck<
        KahootJoinPayload,
        KahootRoomState
      >('join_room', { code: code.toUpperCase(), playerName, customField, showJourney: showJourney() });
      if (!res.ok) {
        setError(res.error);
        return null;
      }
      setRoom(res.state);
      saveRoomState(res.state);
      const socket = getKahootSocket();
      const playerId = socket.id ?? res.state.players[0]?.id;
      if (playerId) {
        saveSession({
          code: res.state.code,
          playerId,
          isHost: res.state.hostId === playerId,
          playerName,
        });
      }
      return res.state;
    },
    [],
  );

  const joinAsDisplay = useCallback(async (code: string) => {
    setError(null);
    lastSequenceRef.current = -1;
    const res = await emitWithAck<{ code: string }, KahootRoomState>('join_as_display', {
      code: code.toUpperCase(),
    });
    if (!res.ok) {
      setError(res.error);
      return null;
    }
    setRoom(res.state);
    return res.state;
  }, []);

  const updateSettings = useCallback(async (settings: Partial<KahootRoomSettings>) => {
    const res = await emitWithAck<Partial<KahootRoomSettings>, KahootRoomState>(
      'update_settings',
      settings,
    );
    if (!res.ok) {
      setError(res.error);
      return null;
    }
    setRoom(res.state);
    return res.state;
  }, []);

  const startGame = useCallback(async () => {
    const res = await emitWithAck<Record<string, never>, KahootRoomState>('start_game', {});
    if (!res.ok) {
      setError(res.error);
      return null;
    }
    setRoom(res.state);
    return res.state;
  }, []);

  const submitAnswer = useCallback(async (optionIndex: number) => {
    const res = await emitWithAck<{ optionIndex: number }, KahootRoomState>('submit_answer', {
      optionIndex,
    });
    if (!res.ok) {
      setError(res.error);
      return null;
    }
    setRoom(res.state);
    return res.state;
  }, []);

  const advancePhase = useCallback(async () => {
    const res = await emitWithAck<Record<string, never>, KahootRoomState>('advance_phase', {});
    if (!res.ok) {
      setError(res.error);
      return null;
    }
    setRoom(res.state);
    return res.state;
  }, []);

  const leaveRoom = useCallback(() => {
    getKahootSocket().emit('leave_room');
    lastSequenceRef.current = -1;
    setRoom(null);
    saveRoomState(null);
    saveSession(null);
  }, []);

  const isHost = room && myId ? room.hostId === myId : false;
  const session = loadSession();

  return {
    room,
    error,
    connected,
    myId,
    isHost,
    session,
    createRoom,
    joinRoom,
    joinAsDisplay,
    updateSettings,
    startGame,
    submitAnswer,
    advancePhase,
    leaveRoom,
    setError,
  };
}
