// Kurucu telefondaki oda mantığı. Soketlerden habersizdir, bu yüzden test edilebilir.
import { Game, IMPLEMENTED } from '../game/engine';
import { addPlayer, createLobby, pickCharacter, removePlayer, setRoleCount, type Lobby } from '../game/lobby';
import { validateRoles, type RoleId } from '../game/roles';
import { PROTOCOL_VERSION, TIMEOUT_MS, type ClientMessage, type HostMessage, type RejectCode } from './protocol';

export interface Peer {
  send(message: HostMessage): void;
  close(): void;
}

interface Connection {
  playerId: string | null;
  seen: number;
  /** Kurucunun kendi ekranı: zaman aşımına uğramaz. */
  local: boolean;
}

export class Room {
  private lobby: Lobby = createLobby();
  private game: Game | null = null;
  private peers = new Map<Peer, Connection>();
  private tokens = new Map<string, string>();
  private nextId = 1;

  constructor(private now: () => number = Date.now) {}

  connect(peer: Peer, local = false): void {
    this.peers.set(peer, { playerId: null, seen: this.now(), local });
  }

  receive(peer: Peer, message: ClientMessage): void {
    const conn = this.peers.get(peer);
    if (!conn) return;
    conn.seen = this.now();

    if (message.t === 'ping') return peer.send({ t: 'pong' });
    if (message.t === 'join') return this.join(peer, conn, message);

    const id = conn.playerId;
    if (!id) return;
    if (message.t === 'character') {
      if (this.game) return;
      this.lobby = pickCharacter(this.lobby, id, message.id);
      this.broadcast();
    } else if (this.game) {
      if (message.t === 'note') this.game.setNote(id, message.text);
      else if (message.t === 'chat') { if (this.game.say(id, message.text)) this.broadcast(); }
      else if (this.game.act(id, message.target, message.phase, message.day)) this.broadcast();
    }
  }

  private join(peer: Peer, conn: Connection, message: Extract<ClientMessage, { t: 'join' }>): void {
    if (conn.playerId) return;
    if (message.v !== PROTOCOL_VERSION) return this.reject(peer, 'version');

    if (this.game) {
      const id = [...this.tokens].find(([, token]) => token === message.token)?.[0];
      if (!id) return this.reject(peer, 'started');
      for (const [other, c] of this.peers) {
        if (c.playerId === id) { this.peers.delete(other); other.close(); }
      }
      conn.playerId = id;
      this.game.setOnline(id, true);
      peer.send({ t: 'welcome', you: id, token: message.token! });
      return this.broadcast();
    }

    const id = `p${this.nextId++}`;
    const result = addPlayer(this.lobby, id, message.name, conn.local);
    if (typeof result === 'string') return this.reject(peer, result);
    const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    this.tokens.set(id, token);
    conn.playerId = id;
    this.lobby = result;
    peer.send({ t: 'welcome', you: id, token });
    this.broadcast();
  }

  disconnect(peer: Peer): void {
    const conn = this.peers.get(peer);
    if (!conn) return;
    this.peers.delete(peer);
    const id = conn.playerId;
    if (!id) return;
    if (this.game) {
      this.game.setOnline(id, false);
    } else {
      this.lobby = removePlayer(this.lobby, id);
      this.tokens.delete(id);
    }
    this.broadcast();
  }

  /** Sessiz kalan bağlantıları düşürür ve oyun saatini ilerletir. */
  tick(): void {
    for (const [peer, conn] of [...this.peers]) {
      if (!conn.local && this.now() - conn.seen > TIMEOUT_MS) {
        peer.close();
        this.disconnect(peer);
      }
    }
    if (this.game?.tick()) this.broadcast();
  }

  setRole(role: RoleId, count: number): void {
    if (this.game || !IMPLEMENTED.includes(role)) return;
    this.lobby = setRoleCount(this.lobby, role, count);
    this.broadcast();
  }

  setReveal(revealOnDeath: boolean): void {
    if (this.game) return;
    this.lobby = { ...this.lobby, revealOnDeath };
    this.broadcast();
  }

  start(): void {
    const { players, roles, revealOnDeath } = this.lobby;
    if (this.game || validateRoles(roles, players.length).length) return;
    this.game = new Game(players, roles, revealOnDeath, this.now);
    this.broadcast();
  }

  /** Oyun bitince: aynı ekiple lobiye dön, ayrılanları çıkar. */
  backToLobby(): void {
    if (this.game?.phase !== 'over') return;
    this.game = null;
    const present = new Set([...this.peers.values()].map((c) => c.playerId));
    this.lobby = { ...this.lobby, players: this.lobby.players.filter((p) => present.has(p.id)) };
    this.broadcast();
  }

  closeAll(): void {
    const peers = [...this.peers.keys()];
    this.peers.clear();
    peers.forEach((p) => p.close());
  }

  private reject(peer: Peer, code: RejectCode): void {
    peer.send({ t: 'reject', code });
    this.peers.delete(peer);
    peer.close();
  }

  private broadcast(): void {
    for (const [peer, conn] of this.peers) {
      if (!conn.playerId) continue;
      peer.send(this.game
        ? { t: 'game', game: this.game.viewFor(conn.playerId) }
        : { t: 'lobby', lobby: this.lobby });
    }
  }
}
