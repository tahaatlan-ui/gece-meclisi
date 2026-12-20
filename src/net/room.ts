// Kurucu telefondaki oda mantığı. Soketlerden habersizdir, bu yüzden test edilebilir.
import { dealRoles, presetMix, SLOTS, validateMix, type Preset, type Slot } from '../game/deal';
import { MIN_PLAYERS } from '../game/roles';
import { Game } from '../game/engine';
import { ROLES } from '../game/roles';
import { addBot, addPlayer, createLobby, pickCharacter, removeBot, removePlayer, setBotLevel, setDaySeconds, setPace, setSlot, PACE_TIMES, type Lobby, type Pace } from '../game/lobby';
import { BotBrain, BotTable, type BotLevel } from '../game/bot';
import { PROTOCOL_VERSION, TIMEOUT_MS, type ClientMessage, type HostMessage, type Transfer, type RejectCode } from './protocol';

export interface Peer {
  address?: string;
  send(message: HostMessage): void;
  close(): void;
}

interface Connection {
  lastAudio?: number;
  playerId: string | null;
  seen: number;
  /** Kurucunun kendi ekranı: zaman aşımına uğramaz. */
  local: boolean;
}

export class Room {
  private handoff?: {peer:Peer;id:string;until:number;data?:Transfer};
  private ended=false;
  candidate() {
    if(!this.game || this.handoff || this.ended)return;
    for(const [peer,c] of this.peers) {
      if(!c.local && c.playerId && peer.address && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(peer.address))
        return this.lobby.players.find(p=>p.id===c.playerId);
    }
  }
  offer(id:string) {
    if(this.candidate()?.id!==id)return;
    for(const [peer,c] of this.peers)if(c.playerId===id){
      this.handoff={peer,id,until:this.now()+20000};
      peer.send({t:'offerHost'});
      return;
    }
  }
  private cancel(){
    const h=this.handoff;
    this.handoff=undefined;
    if(h)for(const [p,c] of this.peers) if(c.local||p===h.peer)p.send({t:'cancelled'});
  }
  private transfer(){
    const h=this.handoff;
    if(!h || !this.game || h.data)return;
    const tokens:[string,string][]=[];
    for(const c of this.peers.values()) if(c.playerId&&!c.local)
      tokens.push([c.playerId, Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2)]);
    h.data={tokens,snapshot:this.game.checkpoint(),nextId:this.nextId,successor:h.id,lobby:this.lobby};
    h.until=this.now()+10000;
    h.peer.send({t:'transfer',data:h.data});
  }
  restore(data:Transfer,self:Peer){
    if(this.peers.size || !data.tokens.some(([id])=>id===data.successor))throw Error('transfer');
    this.game=Game.resume(data.snapshot,this.now);
    this.lobby={...data.lobby,players:data.lobby.players.map(p=>({...p,isHost:p.id===data.successor}))};
    this.tokens=new Map(data.tokens);
    this.nextId=data.nextId;
    this.game.reconnectingHost(new Set(this.lobby.players.filter(p=>p.bot||p.isHost).map(p=>p.id)));
    this.connect(self,true);
    this.receive(self,{t:'join',v:PROTOCOL_VERSION,name:'',token:this.tokens.get(data.successor)});
  }
  private speaker = new Map<string,{id:string;until:number}>();
  private lobby: Lobby = createLobby();
  private game: Game | null = null;
  private peers = new Map<Peer, Connection>();
  private tokens = new Map<string, string>();
  private nextId = 1;
  /** Her botun sıradaki kararı: hangi aşama için ve ne zaman. */
  private botPlans = new Map<string, { key: string; due: number }>();
  private brains = new Map<string, BotBrain>();
  private table = new BotTable();

  constructor(private now: () => number = Date.now, private random: () => number = Math.random, private issueToken=()=>Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2)) {}
  leader(id:string){
    this.lobby={...this.lobby,players:this.lobby.players.map(p=>({...p,isHost:p.id===id}))};
    this.broadcast();
  }

  connect(peer: Peer, local = false): void {
    this.peers.set(peer, { playerId: null, seen: this.now(), local });
  }

  receive(peer: Peer, message: ClientMessage): void {
    const conn = this.peers.get(peer);
    if (!conn) return;
    conn.seen = this.now();

    if (message.t === 'ping') return peer.send({ t: 'pong' });
    if(this.ended)return;
    if(message.t==='cancelHost'||message.t==='acceptHost'||message.t==='hostReady'){
      const h=this.handoff;
      if(!h || h.peer!==peer)return;
      if(message.t==='cancelHost')this.cancel();
      else if(message.t==='acceptHost')this.transfer();
      else if(h.data && peer.address){
        this.ended=true;
        this.handoff=undefined;
        const tokens=new Map(h.data.tokens);
        for(const [p,c] of this.peers) if(c.playerId && p!==peer && !c.local && tokens.has(c.playerId))
          p.send({t:'redirect',address:peer.address,token:tokens.get(c.playerId)!});
        peer.send({t:'takeover'});
        for(const [p,c] of this.peers)if(c.local)p.send({t:'depart'});
      }
      return;
    }
    if(this.handoff?.data)return;
    if (message.t === 'join') return this.join(peer, conn, message);

    const id = conn.playerId;
    if (!id) return;
    if(message.t==='mvp'){
      if(this.game?.nominate(id,message.target))this.broadcast();
      return;
    }
    if (message.t==='voice') {
      const game=this.game, now=this.now();
      if(!game || game.matchId!==message.matchId || game.day!==message.day ||
        game.voiceChannel(id)!==message.channel || now-(conn.lastAudio??-100)<12) return;
      const floor=this.speaker.get(message.channel);
      if(floor && floor.id!==id && floor.until>now) return;
      conn.lastAudio=now;
      this.speaker.set(message.channel,{id,until:now+200});
      for(const [other,c] of this.peers) {
        if(c.playerId && other!==peer && game.voiceChannel(c.playerId)===message.channel)
          other.send({...message,from:id});
      }
      return;
    }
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
    const token = this.issueToken();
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
    if(this.handoff?.peer===peer)this.cancel();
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
    if(this.handoff && this.now()>this.handoff.until)this.cancel();
    if(this.ended || this.handoff?.data)return;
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
    if (this.handoff || this.ended || this.game?.phase !== 'over') return;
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
