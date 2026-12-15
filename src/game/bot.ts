// Bilgisayar oyuncularının kararları. Yalnızca kendi görebildiği bilgiyi (GameView) kullanır; kimsenin rolünü bilmez.
import type { GameView } from './engine';
import { ROLES, type RoleId } from './roles';

/** easy: rastgele. normal: kendi bulduğu ipuçlarına göre. hard: ipucu + köy söylentisi + oylamada sürüye uyma. */
export type BotLevel = 'easy' | 'normal' | 'hard';
export const BOT_LEVELS: BotLevel[] = ['easy', 'normal', 'hard'];

/** "Sohbet": botların birbirine söylediği suçlamalar. Zor botlar bunu okur. */
export class BotTable {
  claims: { by: string; target: string; day: number }[] = [];
  accuse(by: string, target: string, day: number): void {
    if (!this.claims.some((c) => c.by === by && c.target === target && c.day === day)) this.claims.push({ by, target, day });
  }
}

/** Her gün öncesinde "kimden şüpheleniyorum" puanı tutulur. Büyük puan = daha şüpheli. */
export class BotBrain {
  private sus = new Map<string, number>();
  /** Vampir botlar için: kim ekibimize tehlikeli. */
  private threat = new Map<string, number>();
  private done = new Set<string>();
  private claimsRead = 0;
  private spoke = -1;

  /**
   * Yalnızca denge ölçümü için: gerçek oyuncuların sohbette sezdiği şüpheyi taklit eder.
   * Oyunda kullanılmaz; botlar kimsenin rolünü öğrenmez.
   */
  constructor(
    private level: BotLevel,
    private random: () => number,
    private table: BotTable = new BotTable(),
    private intuition?: { chance: number; vampires: () => string[] },
  ) {}

  private add(map: Map<string, number>, id: string, by: number): void {
    map.set(id, (map.get(id) ?? 0) + by);
  }

  /** Her görünümde çağrılır: asılanlardan, kahin sonuçlarından ve söylentilerden öğrenir. */
  observe(v: GameView): void {
    if (this.level === 'easy') return;
    const me = v.you.id;
    const myTeam = ROLES[v.you.role].team;
    const byId = new Map(v.players.map((p) => [p.id, p]));
    const packOf = (id: string) => { const r = byId.get(id)?.role; return !!r && ROLES[r].team === 'vampir'; };

    if (v.phase === 'result' && v.votes && v.deaths.length && !this.done.has(`h${v.day}`)) {
      this.done.add(`h${v.day}`);
      const hanged = v.deaths[0];
      const role = byId.get(hanged)?.role;
      if (role) {
        const vampire = ROLES[role].team === 'vampir';
        for (const [voter, target] of Object.entries(v.votes)) {
          if (voter === me || !target) continue;
          if (myTeam === 'vampir') {
            // Ekibimizden birine oy verenler tehlikelidir.
            if (target === hanged && vampire) this.add(this.threat, voter, 3);
            continue;
          }
          if (target === hanged) this.add(this.sus, voter, vampire ? -2 : 1.5);
          else if (vampire) this.add(this.sus, voter, 0.7);
        }
      }
    }

    for (const c of v.seen) {
      const key = `c${c.day}${c.kind}${c.target}`;
      if (this.done.has(key)) continue;
      this.done.add(key);
      if (c.kind === 'vampire') this.sus.set(c.target, c.yes ? 100 : -50);
      else if (c.kind === 'trace' && c.yes) this.add(this.sus, c.target, 1.2);
      else if (c.kind === 'track' && c.to) this.add(this.sus, c.target, 0.6);
      else if (c.kind === 'visitors') for (const id of c.ids) this.add(this.sus, id, 0.4);
    }

    if (this.intuition && myTeam !== 'vampir' && v.phase === 'day' && !this.done.has(`o${v.day}`)) {
      this.done.add(`o${v.day}`);
      if (this.random() < this.intuition.chance) {
        const alive = new Set(v.players.filter((p) => p.alive).map((p) => p.id));
        const real = this.intuition.vampires().filter((id) => alive.has(id) && id !== me);
        const hit = real[Math.floor(this.random() * real.length)];
        if (hit) { this.add(this.sus, hit, 3); if (this.level === 'hard') this.table.accuse(me, hit, v.day); }
      }
    }

    if (this.level === 'hard') {
      for (; this.claimsRead < this.table.claims.length; this.claimsRead++) {
        const c = this.table.claims[this.claimsRead];
        if (c.by === me) continue;
        if (myTeam === 'vampir') {
          if (packOf(c.target)) this.add(this.threat, c.by, 2);
        } else if (c.target !== me) {
          this.add(this.sus, c.target, 1.8);
        }
      }
    }
  }

  /** undefined: şimdilik yapacak bir şey yok. null: boş bırak. */
  decide(v: GameView): string | null | undefined {
    const a = v.action;
    if (!a || a.done) return undefined;
    this.observe(v);
    const me = v.you.id;
    const role: RoleId = v.you.role;
    const vampire = ROLES[role].team === 'vampir';
    const byId = new Map(v.players.map((p) => [p.id, p]));
    const pack = new Set(vampire ? v.players.filter((p) => p.role && ROLES[p.role].team === 'vampir').map((p) => p.id) : []);
    const noise = (n: number) => this.random() * n;
    const best = (list: string[], score: (id: string) => number): string | null => {
      let top: string | null = null;
      let topScore = -Infinity;
      for (const id of list) {
        const s = score(id);
        if (s > topScore) { top = id; topScore = s; }
      }
      return top;
    };
    const rand = (list: string[]) => list[Math.floor(this.random() * list.length)] ?? null;
    const sus = (id: string) => this.sus.get(id) ?? 0;
    const hard = this.level === 'hard';

    if (a.kind === 'ready') {
      // Zor kahin/vampir "sohbette" konuşur.
      if (hard && this.spoke !== v.day) {
        this.spoke = v.day;
        const known = [...this.sus].filter(([id, s]) => s >= 100 && byId.get(id)?.alive).map(([id]) => id)[0];
        if (known && !vampire) this.table.accuse(me, known, v.day);
        if (vampire && this.random() < 0.7) {
          const victim = rand(v.players.filter((p) => p.alive && p.id !== me && !pack.has(p.id)).map((p) => p.id));
          if (victim) this.table.accuse(me, victim, v.day);
        } else if (!vampire && !known) {
          // Köylüler de şüphelendiklerini söyler; sohbette fikir birliği böyle oluşur.
          const alive = v.players.filter((p) => p.alive && p.id !== me).map((p) => p.id);
          const pick = best(alive, (t) => sus(t) + noise(1.2));
          if (pick && sus(pick) > 0.5) this.table.accuse(me, pick, v.day);
        }
      }
      return a.targets[0] ?? null;
    }

    if (this.level === 'easy') {
      const choices = a.targets.filter((t) => !pack.has(t) && !(a.kind === 'vote' && t === me));
      return rand(choices);
    }

    const T = a.targets;
    switch (a.kind) {
      case 'vote': {
        const cand = T.filter((t) => t !== me && !pack.has(t));
        const tally = (t: string) => Object.values(v.votes ?? {}).filter((x) => x === t).length;
        return best(cand, (t) => {
          let s = vampire ? this.threat.get(t) ?? 0 : sus(t);
          if (hard) s += tally(t) * 0.8;
          return s + noise(hard ? 0.7 : 2.6);
        });
      }
      case 'attack':
      case 'block':
        return best(T, (t) => (hard ? (this.threat.get(t) ?? 0) : 0) + noise(2));
      case 'trap':
        return hard && this.random() < 0.35 && T.includes(me) ? me : rand(T);
      case 'guard':
        return best(T, (t) => (hard ? -sus(t) : 0) + noise(2));
      case 'vest':
        return this.random() < (hard ? 0.4 : 0.6) ? T[0] ?? null : null;
      case 'bomb': {
        const ready = T.includes(me);
        if (ready && this.random() < (hard ? 0.55 : 0.3)) return me;
        return rand(T.filter((t) => t !== me));
      }
      case 'shot':
        return best(T, (t) => sus(t) + noise(hard ? 0.7 : 2.6));
      default:
        break;
    }

    // 'visit': yeteneği olan roller
    if (role === 'kahin') {
      const checked = new Set([...this.done].filter((k) => k.includes('vampire')).map((k) => k.replace(/^c\d+vampire/, '')));
      const fresh = T.filter((t) => !checked.has(t));
      return best(fresh.length ? fresh : T, (t) => (hard ? sus(t) : 0) + noise(2));
    }
    if (role === 'dedektif' || role === 'gozcu' || role === 'izsurucu') {
      return best(T, (t) => (hard ? sus(t) : 0) + noise(2));
    }
    if (role === 'doktor') {
      return best(T, (t) => {
        const own = t === me ? 0.4 : 0;
        return (hard ? -sus(t) * 0.5 : 0) + own + noise(2);
      });
    }
    return rand(T);
  }
}
