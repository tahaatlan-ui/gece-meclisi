// Kurucu telefondaki oda mantığı. Soketlerden habersizdir, bu yüzden test edilebilir.
import { dealRoles, presetMix, SLOTS, validateMix, type Preset, type Slot } from '../game/deal';
import { MIN_PLAYERS } from '../game/roles';
import { Game } from '../game/engine';
import { ROLES } from '../game/roles';
import { addBot, addPlayer, createLobby, pickCharacter, removeBot, removePlayer, setBotLevel, setDaySeconds, setPace, setSlot, PACE_TIMES, type Lobby, type Pace } from '../game/lobby';
import { BotBrain, BotTable, type BotLevel } from '../game/bot';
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
  /** Her botun sıradaki kararı: hangi aşama için ve ne zaman. */
  private botPlans = new Map<string, { key: string; due: number }>();
  private brains = new Map<string, BotBrain>();
  private table = new BotTable();

  constructor(private now: () => number = Date.now, private random: () => number = Math.random) {}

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
      if (message.t === 'note') {
        this.game.setNote(id, message.text);
        // Yalnızca yazana: notu aldığımız ekranında görünsün.
        peer.send({ t: 'game', game: this.game.viewFor(id) });
      }
      else if (message.t === 'ghost') { if (this.game.ghostAct(id, message.kind)) this.broadcast(); }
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
    const moved = this.game?.tick();
    const played = this.playBots();
    if (moved || played) this.broadcast();
  }

  /** Botlar, sıra onlardayken birkaç saniye düşünüp geçerli bir hedefi rastgele seçer. */
  private playBots(): boolean {
    const game = this.game;
    if (!game) return false;
    let changed = false;
    for (const bot of this.lobby.players) {
      if (!bot.bot) continue;
      const view = game.viewFor(bot.id);
      let brain = this.brains.get(bot.id);
      if (!brain) { brain = new BotBrain(this.lobby.botLevel, this.random, this.table); this.brains.set(bot.id, brain); }
      brain.observe(view);
      const { phase, day, action } = view;
      if (!action || action.done) continue;
      const key = `${phase}${day}`;
      const plan = this.botPlans.get(bot.id);
      if (plan?.key !== key) {
        this.botPlans.set(bot.id, { key, due: this.now() + 1500 + this.random() * 4000 });
      } else if (this.now() >= plan.due) {
        const target = brain.decide(view);
        if (target !== undefined) changed = game.act(bot.id, target, phase, day) || changed;
      }
    }
    return changed;
  }

  addBot(): void {
    if (this.game) return;
    this.lobby = addBot(this.lobby, `p${this.nextId++}`);
    this.broadcast();
  }

  removeBot(): void {
    if (this.game) return;
    this.lobby = removeBot(this.lobby);
    this.broadcast();
  }

  setSlot(slot: Slot, count: number): void {
    if (this.game || !SLOTS.includes(slot)) return;
    this.lobby = setSlot(this.lobby, slot, count);
    this.broadcast();
  }

  preset(kind: Preset): void {
    if (this.game) return;
    const n = this.lobby.players.length;
    if (n < MIN_PLAYERS) return;
    this.lobby = { ...this.lobby, mix: presetMix(n, kind) };
    this.broadcast();
  }

  setDay(seconds: number): void {
    if (this.game) return;
    this.lobby = setDaySeconds(this.lobby, seconds);
    this.broadcast();
  }

  setPace(pace: Pace): void {
    if (this.game) return;
    this.lobby = setPace(this.lobby, pace);
    this.broadcast();
  }

  setBotLevel(level: BotLevel): void {
    if (this.game) return;
    this.lobby = setBotLevel(this.lobby, level);
    this.broadcast();
  }

  setReveal(revealOnDeath: boolean): void {
    if (this.game) return;
    this.lobby = { ...this.lobby, revealOnDeath };
    this.broadcast();
  }

  start(): void {
    const { players, mix, revealOnDeath, daySeconds, pace } = this.lobby;
    if (this.game || validateMix(mix, players.length).length) return;
    this.botPlans.clear();
    this.brains.clear();
    this.table = new BotTable();
    this.game = new Game(players, dealRoles(mix), revealOnDeath, this.now, Math.random, daySeconds * 1000, PACE_TIMES[pace]);
    this.broadcast();
  }

  /** Oyun bitince: aynı ekiple lobiye dön, ayrılanları çıkar. */
  backToLobby(): void {
    if (this.game?.phase !== 'over') return;
    this.game = null;
    const present = new Set([...this.peers.values()].map((c) => c.playerId));
    this.lobby = { ...this.lobby, players: this.lobby.players.filter((p) => p.bot || present.has(p.id)) };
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
