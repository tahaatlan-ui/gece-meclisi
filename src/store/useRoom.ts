import { useCallback, useEffect, useRef, useState } from 'react';
import TcpSocket from 'react-native-tcp-socket';
import type { GameView } from '../game/engine';
import type { Lobby } from '../game/lobby';
import { joinRoom, type CloseReason, type Session } from '../net/client';
import { publishRoom } from '../net/discovery';
import { PORT, type HostMessage } from '../net/protocol';
import { hostRoom, type HostSession } from '../net/server';
import type { Net } from '../net/types';

const net = TcpSocket as unknown as Net;

export type RoomError = CloseReason | 'server';

interface State {
  status: 'idle' | 'connecting' | 'lobby';
  lobby: Lobby | null;
  game: GameView | null;
  /** Aşamanın bu telefonun saatine göre bitiş anı. */
  endsAt: number;
  you: string | null;
  isHost: boolean;
  error: RoomError | null;
}

const IDLE: State = { status: 'idle', lobby: null, game: null, endsAt: 0, you: null, isHost: false, error: null };

export function useRoom() {
  const [state, setState] = useState<State>(IDLE);
  const session = useRef<Session | null>(null);
  const host = useRef<HostSession | null>(null);
  const unpublish = useRef<(() => void) | null>(null);
  // Kapatılmış bir oturumdan geç gelen olayları yok saymak için.
  const generation = useRef(0);
  // Oyundan düşersek aynı koltuğa dönebilmek için; uygulama açık kaldıkça saklanır.
  const token = useRef<string | undefined>(undefined);

  const stop = useCallback(() => {
    generation.current++;
    unpublish.current?.();
    session.current?.close();
    unpublish.current = null;
    session.current = null;
    host.current = null;
  }, []);

  const leave = useCallback((error: RoomError | null = null) => {
    stop();
    setState({ ...IDLE, error });
  }, [stop]);

  const handler = () => {
    const mine = generation.current;
    return (m: HostMessage) => {
      if (mine !== generation.current) return;
      if (m.t === 'welcome') {
        token.current = m.token;
        setState((s) => ({ ...s, you: m.you }));
      }
      if (m.t === 'game') {
        const endsAt = Date.now() + m.game.remaining;
        setState((s) => ({ ...s, game: m.game, endsAt, status: 'lobby' }));
      }
      if (m.t === 'lobby') setState((s) => ({ ...s, lobby: m.lobby, game: null, status: 'lobby' }));
    };
  };

  const create = (name: string) => {
    stop();
    const mine = generation.current;
    setState({ ...IDLE, status: 'connecting', isHost: true });
    const created = hostRoom({
      net,
      port: PORT,
      name,
      onMessage: handler(),
      onListening: () => {
        if (mine === generation.current) unpublish.current = publishRoom(name, PORT);
      },
      onError: () => {
        if (mine === generation.current) leave('server');
      },
    });
    host.current = created;
    session.current = created;
  };

  const join = (address: string, port: number, name: string) => {
    stop();
    const mine = generation.current;
    setState({ ...IDLE, status: 'connecting' });
    session.current = joinRoom({
      net,
      host: address,
      port,
      name,
      token: token.current,
      onMessage: handler(),
      onClose: (reason) => {
        if (mine === generation.current) leave(reason);
      },
    });
  };

  useEffect(() => stop, [stop]);

  return { ...state, create, join, leave, session, host };
}

export type RoomStore = ReturnType<typeof useRoom>;
