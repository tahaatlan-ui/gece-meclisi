import { useCallback, useEffect, useRef, useState } from 'react';
import { receiveVoice } from '../audio/radio';
import { Alert, AppState } from 'react-native';
import { File, Paths } from 'expo-file-system';
import TcpSocket from 'react-native-tcp-socket';
import type { GameView } from '../game/engine';
import type { Lobby } from '../game/lobby';
import { joinRoom, type CloseReason, type Session } from '../net/client';
import { publishRoom } from '../net/discovery';
import { PORT, type HostMessage } from '../net/protocol';
import {internet,validInvite} from '../net/internet';
import { hostRoom, type HostSession } from '../net/server';
import type { Net } from '../net/types';

const net = TcpSocket as unknown as Net;

export type RoomError = CloseReason | 'server';

interface State {
  invite?:string;
  status: 'idle' | 'connecting' | 'lobby';
  lobby: Lobby | null;
  game: GameView | null;
  /** Aşamanın bu telefonun saatine göre bitiş anı. */
  endsAt: number;
  you: string | null;
  isHost: boolean;
  error: RoomError | null;
  /** Bağlantı koptu; aynı koltuğa dönmek için deneniyor. */
  reconnecting: boolean;
  /** Son oyundan kalan, geri dönülebilir oturum (uygulama kapansa da). */
  saved: SavedSession | null;
}

export interface SavedSession { address: string; port: number; name: string; token: string; at: number }
const SAVED_FOR_MS = 15 * 60_000;
const RETRY_MS = 2000;
const GIVE_UP_MS = 3 * 60_000;
/** Uygulama yeniden açıldıktan sonra kurucu bulunamazsa vazgeçme süresi. */
const RESUME_GIVE_UP_MS = 15_000;
const sessionFile = () => new File(Paths.document, 'session.json');

const IDLE: State = { status: 'idle', lobby: null, game: null, endsAt: 0, you: null, isHost: false, error: null, reconnecting: false, saved: null };

export function useRoom() {
  const [state, setState] = useState<State>(IDLE);
  const session = useRef<Session | null>(null);
  const host = useRef<HostSession | null>(null);
  const standby = useRef<HostSession|null>(null);
  const accepted = useRef(false);
  const unpublish = useRef<(() => void) | null>(null);
  // Kapatılmış bir oturumdan geç gelen olayları yok saymak için.
  const generation = useRef(0);
  // Oyundan düşersek aynı koltuğa dönebilmek için.
  const token = useRef<string | undefined>(undefined);
  const target = useRef<{ address: string; port: number; name: string } | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lostAt = useRef(0);
  const connectNow = useRef<(() => void) | null>(null);
  const savedOnce = useRef(false);

  const forget = useCallback(() => {
    savedOnce.current = false;
    try { const f = sessionFile(); if (f.exists) f.delete(); } catch { /* yok say */ }
  }, []);

  const stop = useCallback(() => {
    generation.current++;
    accepted.current=false;
    standby.current?.close();
    standby.current=null;
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = null;
    connectNow.current = null;
    unpublish.current?.();
    session.current?.close();
    unpublish.current = null;
    session.current = null;
    host.current = null;
  }, []);

  const leave = useCallback((error: RoomError | null = null) => {
    stop();
    token.current = undefined;
    forget();
    setState({ ...IDLE, error });
  }, [stop, forget]);

  // Uygulama kapanıp açılmışsa yakın zamandaki oyuna dönülebilir.
  useEffect(() => {
    try {
      const f = sessionFile();
      if (!f.exists) return;
      f.text().then((text) => {
        const saved = JSON.parse(text) as SavedSession;
        if (saved.token && Date.now() - saved.at < SAVED_FOR_MS) setState((s) => (s.status === 'idle' ? { ...s, saved } : s));
        else forget();
      }).catch(() => {});
    } catch { /* yok say */ }
  }, [forget]);

  const remember = (address: string, port: number, name: string) => {
    if (savedOnce.current || !token.current) return;
    savedOnce.current = true;
    try {
      const f = sessionFile();
      if (!f.exists) f.create();
      f.write(JSON.stringify({ address, port, name, token: token.current, at: Date.now() } satisfies SavedSession));
    } catch { /* kaydedilemezse yalnızca bu açılışta geçerli olur */ }
  };

  const handler = () => {
    const mine = generation.current;
    let buffered:HostMessage[]=[];
    let successorName='';
    let committed=false;
    const receive=(m: HostMessage):void => {
      if (mine !== generation.current) return;
      if(m.t==='offerHost' && target.current && !host.current){
        Alert.alert('Oda devri','Bu maçı telefonunda yönetmeyi kabul ediyor musun? Telefonun yerel ağda sunucu olacak.',[
          {text:'Reddet',onPress:()=>{if(mine===generation.current)session.current?.send({t:'cancelHost'});}},
          {text:'Kabul et',onPress:()=>{if(mine===generation.current){accepted.current=true;session.current?.send({t:'acceptHost'});}}}
        ],{cancelable:false});
        return;
      }
      if(m.t==='cancelled'){
        accepted.current=false;standby.current?.close();standby.current=null;
        if(host.current)Alert.alert('Devir gerçekleşmedi','Oda bu telefonda devam ediyor.');
        return;
      }
      if(m.t==='transfer' && accepted.current && !standby.current && target.current){
        accepted.current=false;
        successorName=target.current.name;
        buffered=[];
        standby.current=hostRoom({net,port:PORT,name:successorName,transfer:m.data,
          onMessage:msg=>{if(committed)receive(msg);else if(buffered.length<100)buffered.push(msg);},
          onListening:()=>{if(mine===generation.current && standby.current)session.current?.send({t:'hostReady'});},
          onError:()=>{
            if(mine!==generation.current)return;
            if(committed)return leave('server');
            session.current?.send({t:'cancelHost'});
            standby.current?.close();standby.current=null;
          }
        });
        return;
      }
      if(m.t==='takeover' && standby.current){
        committed=true;
        const next=standby.current;
        standby.current=null;
        session.current?.close();
        host.current=next;session.current=next;
        target.current=null;connectNow.current=null;forget();
        unpublish.current=publishRoom(successorName,PORT);
        setState(s=>({...s,isHost:true,reconnecting:false}));
        buffered.forEach(receive);buffered=[];
        return;
      }
      if(m.t==='redirect' && target.current && !host.current){
        const ip=m.address.split('.').map(Number);
        if(ip.length!==4 || ip.some(x=>!Number.isInteger(x)||x<0||x>255) ||
          !(ip[0]===10 || ip[0]===192 && ip[1]===168 || ip[0]===172 && ip[1]>=16 && ip[1]<=31))return;
        forget();
        join(ip.join('.'),PORT,target.current.name,m.token);
        return;
      }
      if(m.t==='depart' && host.current){
        setTimeout(()=>{if(mine===generation.current)leave();},400);
        return;
      }
      if (m.t==='voice') {receiveVoice(m);return;}
      if (m.t === 'welcome') {
        token.current = m.token;
        lostAt.current = 0;
        setState((s) => ({ ...s, you: m.you, reconnecting: false }));
      }
      if (m.t === 'game') {
        const endsAt = Date.now() + m.game.remaining;
        setState((s) => ({ ...s, game: m.game, endsAt, status: 'lobby', reconnecting: false }));
        const t = target.current;
        if (t && m.game.phase !== 'over') remember(t.address, t.port, t.name);
        if (m.game.phase === 'over') forget();
      }
      if (m.t === 'lobby') setState((s) => ({ ...s, lobby: m.lobby, game: null, status: 'lobby', reconnecting: false }));
    };
    return receive;
  };

  const leaveGame=()=>{
    const candidate=host.current?.candidate();
    if(!candidate)return leave();
    Alert.alert('Odadan ayrıl',candidate.name+' sunuculuğu kabul ederse tüm roller ve özel oyun kayıtları cihazına aktarılır. Yalnızca güvendiğin oyuncuya devret.',[
      {text:'Vazgeç',style:'cancel'},
      {text:'Odayı kapat',style:'destructive',onPress:()=>leave()},
      {text:'Devret',onPress:()=>host.current?.offer(candidate.id)}
    ]);
  };

  const create = (name: string) => {
    stop();
    forget();
    target.current = null;
    token.current = undefined;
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

  const join = (address: string, port: number, name: string, resumeToken?: string) => {
    stop();
    if (resumeToken) token.current = resumeToken;
    else if (!target.current || target.current.address !== address) token.current = undefined;
    target.current = { address, port, name };
    const mine = generation.current;
    setState({ ...IDLE, status: 'connecting' });

    const connect = () => {
      if (mine !== generation.current) return;
      if (retryTimer.current) clearTimeout(retryTimer.current);
      retryTimer.current = null;
      session.current?.close();
      const options:Parameters<typeof joinRoom>[0]={
        net, host: address, port, name,
        token: token.current,
        onMessage: handler(),
        onClose: (reason) => {
          if (mine !== generation.current) return;
          accepted.current=false;
          standby.current?.close();standby.current=null;
          // Oyundayken kopan bağlantı: aynı koltuğa dönmek için yeniden denenir.
          const inGame = !!token.current && (reason === 'lost' || reason === 'connect');
          const first = !lostAt.current;
          if (inGame && first) lostAt.current = Date.now();
          if (inGame && Date.now() - lostAt.current < (resumeToken ? RESUME_GIVE_UP_MS : GIVE_UP_MS)) {
            setState((s) => ({ ...s, reconnecting: true }));
            retryTimer.current = setTimeout(connect, RETRY_MS);
            return;
          }
          lostAt.current = 0;
          leave(reason);
        },
      };
      if(validInvite(address)){
        try{
          const client=internet(options,(invite,leader)=>{
            if(mine!==generation.current)return;
            address=invite;
            target.current={address,port,name};
            host.current=leader?client:null;
            setState(s=>({...s,invite,isHost:leader}));
          });
          session.current=client;
        }catch{leave('connect')}
      }else session.current=joinRoom(options);
    };
    connectNow.current = () => { lostAt.current = lostAt.current || Date.now(); connect(); };
    lostAt.current = 0;
    connect();
  };

  const resume = () => {
    const saved = state.saved;
    if (saved) join(saved.address, saved.port, saved.name, saved.token);
  };

  // Telefon kilitliyken ya da uygulama arka plandayken kopan bağlantı, geri dönünce hemen denenir.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && lostAt.current && connectNow.current) connectNow.current();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => stop, [stop]);

  return { ...state, create, join, resume, leave, leaveGame, session, host };
}

export type RoomStore = ReturnType<typeof useRoom>;
