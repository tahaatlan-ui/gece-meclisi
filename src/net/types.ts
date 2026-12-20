// react-native-tcp-socket ile Node'un "net" modülünün ortak alt kümesi.
export interface Sock {
  setNoDelay?(on:boolean):unknown;
  write(data: string): unknown;
  end(): unknown;
  destroy(): unknown;
  setEncoding(encoding: 'utf8'): unknown;
  on(event: 'data', listener: (data: unknown) => void): unknown;
  on(event: 'error' | 'close', listener: () => void): unknown;
}

export interface Server {
  listen(options: { port: number; host: string; reuseAddress?: boolean }, callback: () => void): unknown;
  on(event: 'error', listener: () => void): unknown;
  close(): unknown;
}

export interface Net {
  createServer(onConnection: (socket: Sock) => void): Server;
  createConnection(options: { port: number; host: string }, onConnect: () => void): Sock;
}
