// Oyunun tamamı yalnızca kurucu telefonda çalışır. Diğerlerine sadece viewFor() çıktısı gider.
import type { CharacterId } from './characters';
import { cutsceneSeconds } from '../three/cutscenes';
import { eventsFor, windowScenes, type NightEvent, type NightEventKind, type NightLogEntry } from './events';
import type { LobbyPlayer } from './lobby';
import { MAX_VISITORS, timeline, type Arrival, type Deed, type Step } from './replay';
import { editNote, revealedNote, type DeathCause } from './notes';
import type { AttackResult, StoryEntry } from './story';
import { ROLES, type RoleCounts, type RoleId } from './roles';
import { GHOST_COOLDOWN_MS, LAMP_COUNT, LAMP_OFF_MS, type GhostKind, type GhostProgress } from './ghost';

/** Lobide seçilebilen roller. */
export const IMPLEMENTED = Object.keys(ROLES) as RoleId[];

export const DURATIONS = { reveal: 10_000, night: 30_000, dawn: 8_000, morning: 12_000, day: 90_000, vote: 30_000, result: 10_000, hunter: 15_000 };
export const CHAT_LIMIT = 200;
const CHAT_KEEP = 100;
const CHAT_GAP = 700;
const QUIET_LIMIT = 3;
const VESTS = 3;
/** Bombacının patlatabilmesi için gereken bombalı ev sayısı. */
export const BOMBS_NEEDED = 3;

export type Phase = keyof typeof DURATIONS | 'over';
export type Winner = 'koy' | 'vampir' | 'katil' | 'bombaci' | 'draw';

/** Gece seçiminin ne işe yaradığı; ekran başlığı ve düğmeler için. */
export type ActionKind = 'visit' | 'attack' | 'block' | 'trap' | 'guard' | 'bomb' | 'vest' | 'vote' | 'shot' | 'ready';

/** Oyuncunun gece defteri: nereye gittiği ve ne öğrendiği. Yalnızca sahibine gönderilir. */
export type Clue = { day: number; target: string } & (
  | { kind: 'vampire'; yes: boolean }
  | { kind: 'trace'; yes: boolean }
  | { kind: 'visitors'; ids: string[] }
  | { kind: 'track'; to: string | null }
  /** Tuzakçı: kapana biri yakalandı mı. */
  | { kind: 'snare'; yes: boolean }
  /** Sonuç vermeyen roller: yalnızca gittiğin ev. */
  | { kind: 'went' }
  /** Engellendin ya da tuzağa yakalandın. */
  | { kind: 'failed' });

export interface ChatMessage {
  id: number;
  from: string;
  text: string;
  /** 'ghost': yalnızca ölülerin duyduğu konuşma. */
  channel: 'village' | 'vampire' | 'ghost';
}

interface Player {
  id: string;
  name: string;
  character: CharacterId;
  role: RoleId;
  alive: boolean;
  online: boolean;
  note: string;
  causes: DeathCause[];
  selfHealUsed: boolean;
  jesterWon: boolean;
  lastChat: number;
  seen: Clue[];
  /** Tuzağa yakalandıysa evden çıkamayacağı gecenin numarası. */
  lockedDay: number;
  lastTrap: string | null;
  vests: number;
}

export interface PublicPlayer {
  id: string;
  name: string;
  character: CharacterId;
  alive: boolean;
  online: boolean;
  /** Evi bombayla yıkıldı (herkes görür). */
  ruined: boolean;
  /** Yalnızca bu oyuncunun görmeye hakkı varsa dolu. */
  role: RoleId | null;
}

export interface GameView {
  acclaim?: Record<string,string>;
  matchId?: string;
  ballots?: { day: number; votes: Record<string,string|null> }[];
  voiceChannel?: ChatMessage['channel'] | null;
  phase: Phase;
  day: number;
  /** Aşamanın bitmesine kalan süre (ms). */
  remaining: number;
  you: {
    id: string; role: RoleId; alive: boolean;
    /** Tuzağa yakalandığın için bu gece evden çıkamıyorsun. */
    locked: boolean;
    /** Hayatta Kalan'ın kalan yeleği. */
    vests: number | null;
  };
  /** Bombacıya: bomba koyduğu evler. */
  bombs: string[] | null;
  players: PublicPlayer[];
  /** Şu an seçim yapabiliyorsan dolu. */
  action: { kind: ActionKind; targets: string[]; chosen: string | null; done: boolean } | null;
  /** Vampirler birbirinin gece seçimini görür. */
  packPicks: Record<string, string | null> | null;
  events: NightEvent[];
  /** Gece sonunda oynayan canlandırma: yalnızca kendi gördüklerin. */
  replay: Step[];
  seen: Clue[];
  /** Sabah bombayla yıkılacak evler (sahibinin kimliği); köy bunları tek tek patlatır. */
  blasts: string[];
  /** Son gecenin kurbanları: ertesi gün meydanda yığılıp kalır, gece olurken kaybolur. */
  fallen: string[];
  /** Hayaletlerin söndürdüğü fenerler (sıra numarası). */
  lamps: number[];
  /** Hayaletler çanı her çaldığında artar; telefonlar değişince çan sesi çalar. */
  bell: number;
  /** Ölüysen hayalet görevlerindeki ilerlemen. */
  ghost: GhostProgress | null;
  deaths: string[];
  votes: Record<string, string | null> | null;
  chat: ChatMessage[];
  canChat: boolean;
  /** Tartışmada kaç kişi "Hazırım" dedi. */
  ready: { count: number; total: number } | null;
  /** Asılanların köye açılan notları. */
  notes: { player: string; text: string }[];
  myNote: string;
  /** Oyun bitince dolar: perde arkasında olan her şey. */
  story: StoryEntry[] | null;
  winner: Winner | null;
  winnerIds: string[];
}

const isVampire = (p: Player) => ROLES[p.role].team === 'vampir';

export class Game {
  private acclaim = new Map<string,string>();
  nominate(from:string,target:string) {
    if(this.phase!=='over' || from===target || !this.find(from)?.online || !this.find(target) || this.acclaim.get(from)===target)return false;
    this.acclaim.set(from,target);
    return true;
  }
  readonly matchId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  private ballots: NonNullable<GameView['ballots']> = [];
  voiceChannel(id: string) {
    const p = this.find(id);
    return p?.online ? this.channelFor(p) : null;
  }
  phase: Phase = 'reveal';
  day = 0;
  private endsAt = 0;
  private replays = new Map<string, Step[]>();
  private players: Player[];
  private picks = new Map<string, string | null>();
  private log: NightLogEntry[] = [];
  private story: StoryEntry[] = [];
  private deaths: string[] = [];
  private lastVotes: Record<string, string | null> | null = null;
  private hunters: string[] = [];
  private afterAnnouncement: 'day' | 'night' = 'day';
  private chat: ChatMessage[] = [];
  private chatId = 0;
  private deathThisRound = false;
  private quietRounds = 0;
  private winner: Winner | null = null;
  private bombs = new Set<string>();
  /** Patlayan bombalarla yıkılmış evler. */
  private ruins = new Set<string>();
  /** Bu gece yıkılanlar: sabaha kadar görünmez. */
  private freshRuins = new Set<string>();
  private nightDeaths: string[] = [];
  private durations = { ...DURATIONS };
  private lampsOff = new Map<number, number>();
  private bell = 0;
  private ghostDone = new Map<string, GhostProgress>();
  private ghostReady = new Map<string, number>();

  constructor(
    lobbyPlayers: LobbyPlayer[],
    counts: RoleCounts,
    private revealOnDeath: boolean,
    private now: () => number = Date.now,
    private random: () => number = Math.random,
    private dayMs: number = DURATIONS.day,
    pace: { night: number; vote: number } = { night: DURATIONS.night / 1000, vote: DURATIONS.vote / 1000 },
  ) {
    this.durations = { ...DURATIONS, night: pace.night * 1000, vote: pace.vote * 1000 };
    const deck: RoleId[] = [];
    for (const id of Object.keys(counts) as RoleId[]) {
      for (let i = 0; i < (counts[id] ?? 0); i++) deck.push(id);
    }
    if (deck.length !== lobbyPlayers.length) throw new Error('role count');
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.players = lobbyPlayers.map((p, i) => ({
      id: p.id, name: p.name, character: p.character, role: deck[i],
      alive: true, online: true, note: '', causes: [], selfHealUsed: false,
      jesterWon: false, lastChat: 0, seen: [], lockedDay: 0, lastTrap: null, vests: VESTS,
    }));
    // Evler rastgele dağıtılır: kurucu hep aynı eve düşmez, gelen sıra da yerleşimi belirlemez.
    for (let i = this.players.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [this.players[i], this.players[j]] = [this.players[j], this.players[i]];
    }
    this.enter('reveal');
  }

  // Yalnızca devir kabul edilince yeni kurucunun telefonuna gönderilir.
  checkpoint(): string {
    return JSON.stringify({ at:this.now(), game:this },(_,v)=>
      v instanceof Map || v instanceof Set ? [...v] : v);
  }

  static resume(snapshot:string, now:()=>number=Date.now):Game {
    const {at,game}=JSON.parse(snapshot);
    if(!Number.isFinite(at) || !Array.isArray(game.players) || game.players.length>12) throw Error('snapshot');
    const restored=new Game([],{},true,now);
    const data=restored as unknown as Record<string,unknown>;
    for(const key of Object.keys(restored)) {
      if(typeof data[key]==='function' || !Object.prototype.hasOwnProperty.call(game,key))continue;
      const v=game[key];
      data[key]=data[key] instanceof Map ? new Map(v) : data[key] instanceof Set ? new Set(v) : v;
    }
    const delta=now()-at;
    restored.endsAt+=delta;
    for(const [k,v] of restored.lampsOff) restored.lampsOff.set(k,v+delta);
    for(const [k,v] of restored.ghostReady) restored.ghostReady.set(k,v+delta);
    restored.players.forEach(p=>{p.lastChat+=delta;});
    return restored;
  }

  // ---- Oyuncu eylemleri (hepsi denetlenir) ----

  act(id: string, target: string | null, phase: Phase, day: number): boolean {
    if (phase !== this.phase || day !== this.day) return false; // geç gelen mesaj
    const targets = this.targetsFor(id);
    if (!targets || (target !== null && !targets.includes(target))) return false;
    this.picks.set(id, target);
    this.finishEarly();
    return true;
  }

  say(id: string, raw: string): boolean {
    const p = this.find(id);
    let text = raw.trim().slice(0, CHAT_LIMIT);
    let channel = p && this.channelFor(p);
    // Gündüz "/" ya da ":" ile başlayan mesaj yalnızca hayattaki vampirlere gider; diğerleri yazamaz.
    if (p && channel === 'village' && /^[\/:]/.test(text)) {
      if (!isVampire(p)) return false;
      channel = 'vampire';
      text = text.slice(1).trim();
    }
    if (!p || !channel || !text || this.now() - p.lastChat < CHAT_GAP) return false;
    p.lastChat = this.now();
    this.chat.push({ id: ++this.chatId, from: id, text, channel });
    if (this.chat.length > CHAT_KEEP) this.chat.shift();
    return true;
  }

  /** about: hakkında not alınan oyuncu; '' = genel not. */
  setNote(id: string, text: string): void {
    const p = this.find(id);
    if (p) p.note = editNote(p.note, text, p.alive);
  }

  /** Ölü oyuncunun köyde yaptığı küçük şaka: fener söndürmek ya da çan çalmak. */
  ghostAct(id: string, kind: GhostKind): boolean {
    const p = this.find(id);
    if (!p || p.alive || this.phase === 'over' || this.phase === 'reveal' || this.hunters.includes(id)) return false;
    if (this.now() < (this.ghostReady.get(id) ?? 0)) return false;
    const done = this.ghostDone.get(id) ?? { lamp: 0, bell: 0 };
    if (kind === 'lamp') {
      const lit = Array.from({ length: LAMP_COUNT }, (_, i) => i).filter((i) => !this.lampsOff.has(i));
      if (!lit.length) return false;
      this.lampsOff.set(lit[Math.floor(this.random() * lit.length)], this.now() + LAMP_OFF_MS);
      done.lamp++;
    } else if (kind === 'bell') {
      this.bell++;
      done.bell++;
    } else {
      return false;
    }
    this.ghostDone.set(id, done);
    this.ghostReady.set(id, this.now() + GHOST_COOLDOWN_MS);
    return true;
  }

  reconnectingHost(online:Set<string>){
    for(const p of this.players)p.online=online.has(p.id);
  }

  setOnline(id: string, online: boolean): void {
    const p = this.find(id);
    if (!p) return;
    p.online = online;
    if (!online) this.finishEarly();
  }

  /** Süre dolduysa sonraki aşamaya geçer. Bir şey değiştiyse true. */
  tick(): boolean {
    let moved = false;
    for (const [lamp, until] of this.lampsOff) {
      if (this.now() >= until) { this.lampsOff.delete(lamp); moved = true; }
    }
    if (this.phase === 'over' || this.now() < this.endsAt) return moved;
    this.advance();
    return true;
  }

  // ---- Akış ----

  private enter(phase: Phase, ms?: number): void {
    this.phase = phase;
    this.picks.clear();
    this.endsAt = phase === 'over' ? this.now() : this.now() + (ms ?? (phase === 'day' ? this.dayMs : this.durations[phase]));
  }

  private finishEarly(): void {
    // Oylama süresi dolana kadar sürer: fikir değiştirilebilir.
    // Tartışma, yaşayan herkes "Hazırım" derse erken biter.
    if (this.phase !== 'night' && this.phase !== 'hunter' && this.phase !== 'day') return;
    const done = (id: string) => (this.phase === 'day' ? !!this.picks.get(id) : this.picks.has(id));
    const waiting = this.players.some((p) => p.online && this.targetsFor(p.id) && !done(p.id));
    if (!waiting) this.advance();
  }

  private advance(): void {
    switch (this.phase) {
      case 'reveal': return this.startNight();
      case 'night': return this.resolveNight();
      case 'dawn': return this.enter('morning');
      case 'day': return this.enter('vote');
      case 'vote': return this.resolveVote();
      case 'hunter': return this.resolveHunter();
      case 'morning':
      case 'result': {
        if (this.hunters.length) return this.enter('hunter');
        return this.proceed();
      }
    }
  }

  private proceed(): void {
    const winner = this.checkWin();
    if (winner) return this.finish(winner);
    if (this.afterAnnouncement === 'night') return this.startNight();
    this.lastVotes = null;
    this.enter('day');
  }

  private startNight(): void {
    if (this.day > 0) this.quietRounds = this.deathThisRound ? 0 : this.quietRounds + 1;
    if (this.quietRounds >= QUIET_LIMIT) return this.finish('draw');
    this.deathThisRound = false;
    this.day++;
    this.deaths = [];
    this.log = [];
    this.lastVotes = null;
    this.chat = this.chat.filter((m) => m.channel !== 'vampire');
    this.enter('night');
  }

  private kill(id: string, cause: DeathCause): void {
    const p = this.find(id)!;
    if (!p.alive) {
      p.causes.push(cause);
      return;
    }
    p.alive = false;
    p.causes.push(cause);
    this.deaths.push(id);
    this.deathThisRound = true;
    if (p.role === 'avci') this.hunters.push(id);
  }

  private alivePack(): Player[] {
    return this.players.filter((p) => p.alive && isVampire(p));
  }

  /** Engelleyici, saldırabilecek başka vampir varken engeller; tek kaldıysa saldırır. */
  private blocks(p: Player): boolean {
    return p.role === 'engelleyici' && this.alivePack().some((v) => v.id !== p.id);
  }

  private vampireTarget(voters: Player[]): string | null {
    const leader = voters.find((p) => p.role === 'lider');
    const chosen = leader && this.picks.get(leader.id);
    if (chosen) return chosen;
    const tally = new Map<string, number>();
    for (const v of voters) {
      const t = this.picks.get(v.id);
      if (t) tally.set(t, (tally.get(t) ?? 0) + 1);
    }
    const best = Math.max(0, ...tally.values());
    const top = [...tally].filter(([, n]) => n === best).map(([t]) => t);
    return top.length ? top[Math.floor(this.random() * top.length)] : null;
  }

  /** Gece sırası TASARIM.md bölüm 5'tekiyle aynıdır. */
  private resolveNight(): void {
    this.freshRuins.clear();
    this.nightDeaths = [];
    const alive = this.players.filter((p) => p.alive); // gece başındaki durum
    const locked = new Set(alive.filter((p) => p.lockedDay === this.day).map((p) => p.id));
    const pickOf = (p: Player) => (locked.has(p.id) ? null : this.picks.get(p.id) ?? null);
    const role = (id: string) => this.find(id)!.role;

    // 1) Tuzaklar kurulur, 2) Engelleyici birini evde tutar (tuzağa giderse tutamaz).
    const trappers = alive.filter((p) => p.role === 'tuzakci' && pickOf(p));
    const blocker = alive.find((p) => this.blocks(p) && pickOf(p));
    let blocked: string | null = null;
    if (blocker) {
      const t = pickOf(blocker)!;
      if (!trappers.some((p) => pickOf(p) === t) && role(t) !== 'katil') blocked = t;
    }
    if (blocked && !locked.has(blocked)) {
      this.log.push({ kind: 'blocked', target: blocked, actor: blocker!.id });
      this.tell({ t: 'block', actor: blocker!.id, target: blocked });
    }
    const free = (p: Player) => !locked.has(p.id) && p.id !== blocked;

    const traps = new Set<string>();
    for (const p of trappers.filter(free)) {
      traps.add(pickOf(p)!);
      p.lastTrap = pickOf(p);
      this.tell({ t: 'trap', actor: p.id, target: pickOf(p)! });
    }
    for (const p of alive) if (p.role === 'tuzakci' && !trappers.filter(free).includes(p)) p.lastTrap = null;

    // 3) Kim hangi eve gidiyor?
    const voters = alive.filter((p) => isVampire(p) && free(p) && !this.blocks(p));
    const prey = this.vampireTarget(voters);
    const carrier = prey
      ? (['vampir', 'lider', 'engelleyici'] as RoleId[]).map((r) => voters.find((p) => p.role === r)).find(Boolean)
      : undefined;
    const visits = new Map<string, string>();
    for (const p of alive.filter(free)) {
      if (p === carrier) visits.set(p.id, prey!);
      else if (isVampire(p) && !this.blocks(p)) continue; // diğer vampirler evde kalır
      else if (p.role === 'hayatta') continue;
      else {
        const t = pickOf(p);
        if (t && t !== p.id) visits.set(p.id, t);
      }
    }

    // 4) Tuzağa giden herkes yakalanır: işi iptal, ertesi gece evde.
    const caught = new Set<string>();
    for (const [actor, house] of visits) {
      if (!traps.has(house) || role(actor) === 'tuzakci') continue;
      caught.add(actor);
      this.find(actor)!.lockedDay = this.day + 1;
      this.log.push({ kind: 'trapped', target: actor });
      this.tell({ t: 'caught', actor, target: house });
      if (actor === carrier?.id || role(actor) === 'katil') {
        this.log.push({ kind: 'savedTrap', target: house, actor, blade: role(actor) === 'katil' });
        this.tell({ t: 'attack', actor, target: house, by: actor === carrier?.id ? 'vampire' : 'serialKiller', result: 'savedTrap', saver: trappers.find((p) => free(p) && pickOf(p) === house)?.id });
      }
    }
    const able = (p: Player) => free(p) && !caught.has(p.id);

    // 5) Yelek, doktor, muhafız
    const vested = new Set<string>();
    for (const p of alive.filter((x) => x.role === 'hayatta' && able(x))) {
      if (pickOf(p) !== p.id || p.vests <= 0) continue;
      p.vests--;
      vested.add(p.id);
    }
    const healed = new Map<string, string>();
    for (const d of alive.filter((p) => p.role === 'doktor' && able(p))) {
      const t = pickOf(d);
      if (!t) continue;
      healed.set(t, d.id);
      if (t === d.id) d.selfHealUsed = true;
    }
    const guards = new Map<string, Player>();
    for (const g of alive.filter((p) => p.role === 'muhafiz' && able(p))) {
      const t = visits.get(g.id);
      if (t) guards.set(t, g);
    }

    // 6) Saldırılar: önce vampirler, sonra Seri Katil.
    const attacks: { target: string; actor: string; cause: DeathCause }[] = [];
    if (carrier && !caught.has(carrier.id)) attacks.push({ target: prey!, actor: carrier.id, cause: 'vampire' });
    for (const k of alive.filter((p) => p.role === 'katil' && able(p))) {
      const t = visits.get(k.id);
      if (t) attacks.push({ target: t, actor: k.id, cause: 'serialKiller' });
    }
    const hit = (kind: NightEventKind, id: string, actor: string, cause: DeathCause, blade = cause === 'serialKiller') => {
      if (healed.has(id)) {
        this.log.push({ kind: 'savedDoctor', target: id, actor: healed.get(id), blade, ...(kind === 'diedByGuard' && { shot: true }) });
      } else {
        this.log.push({ kind, target: id, actor, blade });
        this.kill(id, cause);
      }
    };
    const attacked = new Set<string>();
    /** Kimin kapısına, kime gösterilecek gri gölge gelecek. */
    const arrivals: [viewer: string, house: string, does: Arrival][] = [];
    const told = (a: (typeof attacks)[number], result: AttackResult, saver?: string) =>
      this.tell({ t: 'attack', actor: a.actor, target: a.target, by: a.cause === 'vampire' ? 'vampire' : 'serialKiller', result, ...(saver && { saver }) });
    for (const a of attacks) {
      attacked.add(a.target);
      const guard = guards.get(a.target);
      // Evindeysen saldırganın gelişini görürsün.
      if (!visits.has(a.target)) arrivals.push([a.target, a.target, 'attack']);
      if (guard) {
        arrivals.push([guard.id, a.target, 'attack']);
        guards.delete(a.target); // muhafız yalnızca ilk saldırganı durdurur
        this.log.push({ kind: 'savedGuard', target: a.target, actor: guard.id, blade: a.cause === 'serialKiller' });
        told(a, 'savedGuard', guard.id);
        if (!healed.has(a.actor)) this.tell({ t: 'killedByGuard', actor: guard.id, target: a.actor });
        if (!healed.has(guard.id)) this.tell({ t: 'guardDied', actor: a.actor, target: guard.id });
        hit('diedByGuard', a.actor, guard.id, 'guard');
        hit('diedGuarding', guard.id, a.actor, 'guard', a.cause === 'serialKiller');
      } else if (vested.has(a.target)) {
        this.log.push({ kind: 'savedVest', target: a.target, blade: a.cause === 'serialKiller' });
        told(a, 'savedVest', a.target);
      } else if (a.cause !== 'vampire' || role(a.target) !== 'katil') {
        told(a, healed.has(a.target) ? 'savedDoctor' : 'died', healed.get(a.target));
        hit('died', a.target, a.actor, a.cause);
      }
    }

    // 7) Bomba koyma veya patlatma
    for (const b of alive.filter((p) => p.role === 'bombaci' && able(p))) {
      const t = pickOf(b);
      if (t === b.id && this.bombs.size >= BOMBS_NEEDED) {
        // Bombalı bir evde bulunan herkes ölür; hiçbir koruma işlemez.
        const dead = alive.filter((p) => this.bombs.has(visits.get(p.id) ?? p.id)).map((p) => p.id);
        this.tell({ t: 'blast', actor: b.id, dead });
        for (const p of alive) {
          if (this.bombs.has(visits.get(p.id) ?? p.id)) {
            this.log.push({ kind: 'diedBlast', target: p.id, actor: b.id });
            this.kill(p.id, 'bomb');
          }
        }
        for (const house of this.bombs) { this.ruins.add(house); this.freshRuins.add(house); }
        this.bombs.clear();
      } else if (t && t !== b.id) {
        this.bombs.add(t);
        this.tell({ t: 'bomb', actor: b.id, target: t });
        this.deathThisRound = true; // hazırlık sürerken oyun berabere sayılmasın
      }
    }

    // 8) Bilgi rolleri
    for (const p of alive.filter(able)) {
      const t = pickOf(p);
      if (!t) continue;
      if (p.role === 'kahin') {
        const yes = isVampire(this.find(t)!) && role(t) !== 'lider';
        p.seen.push({ day: this.day, kind: 'vampire', target: t, yes });
        this.tell({ t: 'vampireCheck', actor: p.id, target: t, yes });
      }
      if (p.role === 'dedektif') {
        const yes = attacked.has(visits.get(t) ?? '');
        p.seen.push({ day: this.day, kind: 'trace', target: t, yes });
        this.tell({ t: 'traceCheck', actor: p.id, target: t, yes });
      }
      if (p.role === 'gozcu') {
        p.seen.push({ day: this.day, kind: 'visitors', target: t, ids: [...visits].filter(([who, house]) => house === t && who !== p.id).map(([who]) => who) });
      }
      if (p.role === 'izsurucu') p.seen.push({ day: this.day, kind: 'track', target: t, to: visits.get(t) ?? null });
    }

    // Gece defteri: bilgi rolü olmayanlar da nereye gittiğini hatırlar.
    const informed: RoleId[] = ['kahin', 'dedektif', 'gozcu', 'izsurucu'];
    for (const p of alive.filter((x) => !isVampire(x) && x.role !== 'hayatta')) {
      const t = pickOf(p);
      // Tuzakçı kendi evine de kapan kurabilir; diğerlerinde kendini seçmek bir eve gitmek değildir.
      if (!t || (t === p.id && p.role !== 'tuzakci')) continue;
      const day = this.day;
      if (!able(p)) p.seen.push({ day, kind: 'failed', target: t });
      else if (p.role === 'tuzakci') p.seen.push({ day, kind: 'snare', target: t, yes: [...caught].some((who) => visits.get(who) === t) });
      else if (!informed.includes(p.role)) p.seen.push({ day, kind: 'went', target: t });
    }

    // 9) Canlandırma: herkes kendi gidişini, sonra kendisine görünen gölgeleri izler.
    if (blocked && !locked.has(blocked)) arrivals.push([blocked, blocked, 'block']);
    for (const who of caught) {
      const house = visits.get(who)!;
      for (const p of trappers.filter(free)) if (pickOf(p) === house) arrivals.push([p.id, house, 'trapped']);
      // Saldırgan kapındaki tuzağa bastıysa ev sahibi de görür.
      if (who === carrier?.id || role(who) === 'katil') arrivals.push([house, house, 'trapped']);
    }
    for (const p of alive.filter(able)) {
      const t = pickOf(p);
      if (!t) continue;
      if (p.role === 'gozcu') {
        for (const [who, house] of visits) if (house === t && who !== p.id) arrivals.push([p.id, t, 'walk']);
      }
      const to = p.role === 'izsurucu' ? visits.get(t) : undefined;
      if (to) arrivals.push([p.id, to, 'walk']);
    }
    const deeds: Partial<Record<RoleId, Deed>> = {
      tuzakci: 'trap', doktor: 'heal', muhafiz: 'guard', kahin: 'seer', dedektif: 'inspect',
      gozcu: 'watch', izsurucu: 'track', engelleyici: 'block', bombaci: 'bomb', katil: 'knife',
    };
    this.replays = new Map(alive.map((p) => {
      const to = visits.get(p.id);
      const steps: Step[] = to
        ? [{ t: 'go', house: to, deed: p === carrier ? 'bite' : deeds[p.role] ?? 'visit', ...(caught.has(p.id) && { caught: true }) }]
        : [];
      // Pencere sahnesinde göreceğin şey köyde bir kez daha oynamaz.
      const window = new Set(eventsFor(p.id, this.log).map((e) => e.kind));
      const shown: Record<Arrival, boolean> = {
        attack: ['savedDoctor', 'savedGuard', 'savedVest', 'died', 'diedGuarding', 'diedByGuard']
          .some((k) => window.has(k as NightEventKind)),
        block: window.has('blocked'),
        trapped: window.has('savedTrap'),
        walk: false,
      };
      for (const [viewer, house, does] of arrivals) {
        if (viewer === p.id && !shown[does] && steps.length <= MAX_VISITORS) steps.push({ t: 'visitor', house, does });
      }
      return [p.id, steps];
    }));

    this.nightDeaths = [...this.deaths];
    this.afterAnnouncement = 'day';
    // Önce, hâlâ geceyken, herkesin canlandırması bitsin; sonra sabah duyurusu.
    const seconds = Math.max(0, ...this.players.map((p) =>
      timeline(this.replays.get(p.id) ?? []).total + cutsceneSeconds(windowScenes(eventsFor(p.id, this.log), true))));
    if (seconds > 0) this.enter('dawn', Math.ceil(seconds + 2) * 1000);
    else this.enter('morning');
  }

  private resolveVote(): void {
    const votes: Record<string, string | null> = {};
    const tally = new Map<string, number>();
    for (const [voter, target] of this.picks) {
      votes[voter] = target;
      if (target) tally.set(target, (tally.get(target) ?? 0) + (this.find(voter)!.role === 'muhtar' ? 2 : 1));
    }
    const best = Math.max(0, ...tally.values());
    const top = [...tally].filter(([, n]) => n === best);
    this.deaths = [];
    this.log = [];
    if (top.length === 1) {
      const condemned = this.find(top[0][0])!;
      if (condemned.role === 'soytari') condemned.jesterWon = true;
      this.kill(condemned.id, 'hanged');
      this.tell({ t: 'hang', target: condemned.id, votes: best });
    } else {
      this.tell({ t: 'noHang' });
    }
    this.ballots.push({ day: this.day, votes });
    this.lastVotes = votes;
    this.afterAnnouncement = 'night';
    // Biri asılıyorsa önce idam sahnesi (yaklaşık 5 sn) oynar, ardından karar ve not kartı 5 sn kalır.
    this.enter('result', this.durations.result + (this.deaths.length ? 5_000 : 0));
  }

  private resolveHunter(): void {
    const hunter = this.hunters.shift()!;
    const target = this.picks.get(hunter);
    this.deaths = [];
    this.log = [];
    this.lastVotes = null;
    if (target) {
      this.log.push({ kind: 'hunterShot', target, actor: hunter });
      this.tell({ t: 'hunter', actor: hunter, target });
      this.kill(target, 'hunter');
    }
    // Vurulanı duyur, sonra kaldığı yerden devam et.
    this.enter(this.afterAnnouncement === 'day' ? 'morning' : 'result');
  }

  private checkWin(): Winner | null {
    const alive = this.players.filter((p) => p.alive);
    const vampires = alive.filter(isVampire).length;
    const killer = alive.find((p) => p.role === 'katil') ?? alive.find((p) => p.role === 'bombaci');
    if (alive.length === 0) return 'draw';
    if (killer && alive.length <= 2) return killer.role as 'katil' | 'bombaci';
    if (!killer && vampires === 0) return 'koy';
    if (!killer && vampires >= alive.length - vampires) return 'vampir';
    return null;
  }

  private finish(winner: Winner): void {
    this.winner = winner;
    this.enter('over');
  }

  private tell(entry: StoryEntry extends infer E ? E extends StoryEntry ? Omit<E, 'day'> : never : never): void {
    this.story.push({ day: this.day, ...entry } as StoryEntry);
  }

  // ---- Görünürlük ----

  private find(id: string): Player | undefined {
    return this.players.find((p) => p.id === id);
  }

  private targetsFor(id: string): string[] | null {
    const me = this.find(id);
    if (!me) return null;
    const alive = this.players.filter((p) => p.alive);
    const others = alive.filter((p) => p.id !== id).map((p) => p.id);
    if (this.phase === 'hunter') return this.hunters[0] === id ? others : null;
    if (!me.alive) return null;
    // Asma oylamasında kendine de oy verebilirsin.
    if (this.phase === 'vote') return alive.map((p) => p.id);
    if (this.phase === 'day') return [id];
    if (this.phase !== 'night' || me.lockedDay === this.day) return null;
    if (isVampire(me)) return alive.filter((p) => !isVampire(p)).map((p) => p.id);
    switch (me.role) {
      case 'doktor': return me.selfHealUsed ? others : [...others, id];
      case 'tuzakci': return alive.map((p) => p.id).filter((t) => t !== me.lastTrap);
      case 'hayatta': return me.vests > 0 ? [id] : null;
      case 'bombaci': {
        const houses = others.filter((t) => !this.bombs.has(t));
        return this.bombs.size >= BOMBS_NEEDED ? [...houses, id] : houses;
      }
      default: return others;
    }
  }

  private kindFor(me: Player): ActionKind {
    if (this.phase === 'vote') return 'vote';
    if (this.phase === 'day') return 'ready';
    if (this.phase === 'hunter') return 'shot';
    if (isVampire(me)) return this.blocks(me) ? 'block' : 'attack';
    const kinds: Partial<Record<RoleId, ActionKind>> = { tuzakci: 'trap', muhafiz: 'guard', bombaci: 'bomb', hayatta: 'vest' };
    return kinds[me.role] ?? 'visit';
  }

  private channelFor(p: Player): ChatMessage['channel'] | null {
    // Ölüler kendi aralarında konuşur; atış bekleyen Avcı bilgi alamasın.
    if (!p.alive) return this.phase === 'over' || this.hunters.includes(p.id) ? null : 'ghost';
    if (this.phase === 'day' || this.phase === 'vote') return 'village';
    return this.phase === 'night' && isVampire(p) ? 'vampire' : null;
  }

  viewFor(id: string): GameView {
    const me = this.find(id)!;
    const over = this.phase === 'over';
    const targets = this.targetsFor(id);
    const sees = (p: Player) =>
      over || p.id === id || (this.revealOnDeath && !p.alive && !hidden.has(p.id)) || (isVampire(me) && isVampire(p))
      // Asılanın rolü her zaman notlarıyla birlikte açılır.
      || p.causes[0] === 'hanged';
    const pack = this.phase === 'night' && isVampire(me) && me.alive;
    // Gece sonunda kimin öldüğü sabaha kadar saklanır; herkes yalnızca kendi başına geleni görür.
    const hidden = new Set(this.phase === 'dawn' ? this.deaths.filter((d) => d !== id) : []);

    let votes = this.phase === 'result' ? this.lastVotes : null;
    if (this.phase === 'vote') votes = Object.fromEntries(this.picks);

    const winnerIds = this.winner
      ? this.players
          .filter((p) => p.jesterWon || (p.role === 'hayatta' && p.alive)
            || (this.winner === 'katil' || this.winner === 'bombaci' ? p.role === this.winner : ROLES[p.role].team === this.winner))
          .map((p) => p.id)
      : [];

    return {
      phase: this.phase,
      day: this.day,
      remaining: Math.max(0, this.endsAt - this.now()),
      you: {
        id, role: me.role, alive: me.alive,
        locked: me.alive && this.phase === 'night' && me.lockedDay === this.day,
        vests: me.role === 'hayatta' ? me.vests : null,
      },
      bombs: me.role === 'bombaci' ? [...this.bombs] : null,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, character: p.character, alive: p.alive || hidden.has(p.id), online: p.online,
        ruined: this.ruins.has(p.id) && !((this.phase === 'dawn' || this.phase === 'morning') && this.freshRuins.has(p.id)),
        role: sees(p) ? p.role : null,
      })),
      action: targets && { kind: this.kindFor(me), targets, chosen: this.picks.get(id) ?? null, done: this.picks.has(id) },
      packPicks: pack
        ? Object.fromEntries(this.players.filter(isVampire).map((p) => [p.id, this.picks.get(p.id) ?? null]))
        : null,
      events: this.phase === 'night' || this.phase === 'reveal' ? [] : eventsFor(id, this.log),
      replay: this.phase === 'dawn' ? this.replays.get(id) ?? [] : [],
      seen: me.seen,
      blasts: this.phase === 'morning' ? [...this.freshRuins] : [],
      fallen: this.phase === 'dawn' ? [] : [...this.nightDeaths],
      lamps: this.phase === 'over' ? [] : [...this.lampsOff.keys()],
      bell: this.bell,
      ghost: me.alive ? null : this.ghostDone.get(id) ?? { lamp: 0, bell: 0 },
      deaths: this.phase === 'night' || this.phase === 'dawn' ? [] : this.deaths,
      votes,
      chat: this.chat.filter((m) => over || m.channel === 'village'
        || (m.channel === 'vampire' ? isVampire(me) && me.alive : !me.alive && !this.hunters.includes(id))),
      ready: this.phase === 'day' ? {
        count: this.players.filter((p) => p.alive && this.picks.get(p.id)).length,
        total: this.players.filter((p) => p.alive && p.online).length,
      } : null,
      canChat: this.channelFor(me) !== null,
      notes: this.players.flatMap((p) => {
        const text = revealedNote(p.note, p.causes);
        return text ? [{ player: p.id, text }] : [];
      }),
      myNote: me.note,
      matchId: this.matchId,
      voiceChannel: this.voiceChannel(id),
      acclaim: over ? Object.fromEntries(this.acclaim) : undefined,
      ballots: over ? this.ballots : undefined,
      story: over ? this.story : null,
      winner: this.winner,
      winnerIds,
    };
  }
}
