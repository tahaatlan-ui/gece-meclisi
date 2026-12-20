import { encode, LineDecoder, parseClientMessage, PROTOCOL_VERSION, type Transfer, type ClientMessage, type HostMessage } from './protocol';
import { Room, type Peer } from './room';
import type { Net, Sock } from './types';
import type { Preset, Slot } from '../game/deal';
import type { Session } from './client';
import type { BotLevel } from '../game/bot';
import type { Pace } from '../game/lobby';

export interface HostSession extends Session {
  candidate(): ReturnType<Room['candidate']>;
  offer(id:string):void;
  setSlot(slot: Slot, count: number): void;
  setReveal(value: boolean): void;
  setDay(seconds: number): void;
  setPace(pace: Pace): void;
  setBotLevel(level: BotLevel): void;
  preset(kind: Preset): void;
  addBot(): void;
  removeBot(): void;
  start(): void;
  backToLobby(): void;
}

export interface HostOptions {
  transfer?:Transfer;
  net: Net;
  port: number;
  name: string;
  onMessage: (message: HostMessage) => void;
  onListening: () => void;
  onError: () => void;
}

export function hostRoom({ transfer, net, port, name, onMessage, onListening, onError }: HostOptions): HostSession {
  const room = new Room();
  const sockets = new Set<Sock>();

  const server = net.createServer((socket) => {
    sockets.add(socket);
    const decoder = new LineDecoder();
    const peer: Peer = {
      address: (socket as Sock & {remoteAddress?:string}).remoteAddress?.replace(/^::ffff:/,''),
      send: (m) => { socket.write(encode(m)); },
      close: () => { socket.end(); },
    };
    const drop = () => {
      sockets.delete(socket);
      room.disconnect(peer);
      socket.destroy();
    };
    room.connect(peer);
    socket.setNoDelay?.(true);
    socket.setEncoding('utf8');
    socket.on('data', (data) => {
      try {
        for (const raw of decoder.push(String(data))) {
          const message = parseClientMessage(raw);
          if (message) room.receive(peer, message);
        }
      } catch {
        drop();
      }
    });
    socket.on('error', drop);
    socket.on('close', drop);
  });

  // Kurucu da diğer oyuncularla aynı mesajları alır.
  const self: Peer = { send: onMessage, close: () => {} };
  const timer = setInterval(() => room.tick(), 500);

  server.on('error', onError);
  server.listen({ port, host: '0.0.0.0', reuseAddress: true }, () => {
    if(transfer){
      try{room.restore(transfer,self);}catch{onError();return;}
      onListening();
      return;
    }
    room.connect(self, true);
    room.receive(self, { t: 'join', v: PROTOCOL_VERSION, name });
    onListening();
  });

  return {
    candidate: ()=>room.candidate(),
    offer: id=>room.offer(id),
    send: (m: ClientMessage) => room.receive(self, m),
    setSlot: (slot, count) => room.setSlot(slot, count),
    setReveal: (value) => room.setReveal(value),
    setDay: (seconds) => room.setDay(seconds),
    setPace: (pace) => room.setPace(pace),
    setBotLevel: (level) => room.setBotLevel(level),
    preset: (kind) => room.preset(kind),
    addBot: () => room.addBot(),
    removeBot: () => room.removeBot(),
    start: () => room.start(),
    backToLobby: () => room.backToLobby(),
    close: () => {
      clearInterval(timer);
      room.closeAll();
      sockets.forEach((s) => s.destroy());
      sockets.clear();
      server.close();
    },
  };
}
