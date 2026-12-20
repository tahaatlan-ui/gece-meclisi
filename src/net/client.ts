import { encode, LineDecoder, MAX_HOST_LINE, PING_MS, PROTOCOL_VERSION, TIMEOUT_MS, type ClientMessage, type HostMessage, type RejectCode } from './protocol';
import type { Net } from './types';

export type CloseReason = RejectCode | 'lost' | 'connect';

export interface Session {
  send(message: ClientMessage): void;
  close(): void;
}

export interface JoinOptions {
  net: Net;
  host: string;
  port: number;
  name: string;
  /** Oyun sürerken aynı oyuncu olarak geri dönmek için. */
  token?: string;
  onMessage: (message: HostMessage) => void;
  /** Yalnızca istem dışı kapanışta, bir kez çağrılır. */
  onClose: (reason: CloseReason) => void;
}

export function joinRoom({ net, host, port, name, token, onMessage, onClose }: JoinOptions): Session {
  const decoder = new LineDecoder(MAX_HOST_LINE);
  let closed = false;
  let connected = false;
  let seen = Date.now();

  const socket = net.createConnection({ host, port }, () => {
    connected = true;
    seen = Date.now();
    send({ t: 'join', v: PROTOCOL_VERSION, name, token });
  });

  const close = () => {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    socket.destroy();
  };
  const fail = (reason: CloseReason) => {
    if (closed) return;
    close();
    onClose(reason);
  };
  const send = (message: ClientMessage) => {
    if (!closed && connected) socket.write(encode(message));
  };
  const timer = setInterval(() => {
    if (Date.now() - seen > TIMEOUT_MS) fail(connected ? 'lost' : 'connect');
    else send({ t: 'ping' });
  }, PING_MS);

  socket.setNoDelay?.(true);
  socket.setEncoding('utf8');
  socket.on('data', (data) => {
    seen = Date.now();
    try {
      for (const message of decoder.push(String(data)) as HostMessage[]) {
        if (message.t === 'reject') return fail(message.code);
        if (!closed) onMessage(message);
      }
    } catch {
      fail('lost');
    }
  });
  socket.on('error', () => fail(connected ? 'lost' : 'connect'));
  socket.on('close', () => fail(connected ? 'lost' : 'connect'));

  return { send, close };
}
