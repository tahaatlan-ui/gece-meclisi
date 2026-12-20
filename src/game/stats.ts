// Telefonda tutulan oyun geçmişi ve başarımlar. İnternet gerekmez; her telefon yalnızca kendi oyunlarını sayar.
import type { GameView } from './engine';
import { BELL_GOAL, LAMP_GOAL } from './ghost';
import { ROLES, type RoleId } from './roles';

export const ACHIEVEMENTS = [
  'first', 'untouched', 'savior', 'seer', 'vampire', 'jester', 'hunter', 'bomber',
  'guardian', 'trapper', 'killer', 'survivor', 'ghost', 'games10', 'wins10', 'streak3',
] as const;
export type AchievementId = (typeof ACHIEVEMENTS)[number];

export interface RoleTally { played: number; won: number }

export function season(now:number){
  const d=new Date(now);
  return d.getFullYear()+' · S'+(1+Math.floor(d.getMonth()/3));
}
export interface Stats {
  seasons?:Record<string,RoleTally & {xp:number}>;
  xp?: number;
  daily?: { date: string; played: number; won: number; survived: number };
  games: number;
  wins: number;
  /** Oyun bittiğinde hayatta kalınan oyun sayısı. */
  survived: number;
  streak: number;
  bestStreak: number;
  /** Doktor olarak toplam kurtardığın kişi. */
  saves: number;
  byRole: Partial<Record<RoleId, RoleTally>>;
  /** Başarım → kazanıldığı an (ms). */
  achievements: Partial<Record<AchievementId, number>>;
  /** Aynı oyunun iki kez sayılmasını önler. */
  last: string;
}

export const EMPTY_STATS: Stats = { games: 0, wins: 0, survived: 0, streak: 0, bestStreak: 0, saves: 0, byRole: {}, achievements: {}, last: '' };

export function localDay(now: number) {
  const d = new Date(now);
  return [d.getFullYear(), d.getMonth()+1, d.getDate()].join('-');
}

export function progress(stats: Stats, now: number) {
  const xp = stats.xp ?? stats.games*30 + stats.wins*20 + stats.survived*10;
  const date = localDay(now);
  const daily = stats.daily?.date === date ? stats.daily : { date, played: 0, won: 0, survived: 0 };
  return { xp, daily, level: 1 + Math.floor(xp/100)%20, prestige: Math.floor(xp/2000) };
}

/** Bitmiş bir oyundan, bu oyuncunun başarımlarını belirleyen olgular. */
export function facts(g: GameView) {
  const me = g.you.id;
  const role = g.you.role;
  const story = g.story ?? [];
  const roleOf = (id: string) => g.players.find((p) => p.id === id)?.role ?? null;
  const won = g.winnerIds.includes(me);
  const alive = g.you.alive;
  const traps = story.filter((e) => e.t === 'trap' && e.actor === me) as { day: number; target: string }[];
  const caught = story.filter((e) => e.t === 'caught') as { day: number; target: string }[];
  return {
    role, won, alive,
    saves: story.filter((e) => e.t === 'attack' && e.result === 'savedDoctor' && e.saver === me).length,
    guards: story.filter((e) => e.t === 'attack' && e.result === 'savedGuard' && e.saver === me).length,
    seerHit: story.some((e) => e.t === 'vampireCheck' && e.actor === me && e.yes),
    hunterHit: story.some((e) => {
      if (e.t !== 'hunter' || e.actor !== me) return false;
      const r = roleOf(e.target);
      return !!r && ROLES[r].team === 'vampir';
    }),
    bigBlast: story.some((e) => e.t === 'blast' && e.actor === me && e.dead.length >= 3),
    catches: traps.reduce((n, t) => n + caught.filter((c) => c.day === t.day && c.target === t.target).length, 0),
    ghostDone: !alive && !!g.ghost && g.ghost.lamp >= LAMP_GOAL && g.ghost.bell >= BELL_GOAL,
  };
}

/** Oyunu sayar; bu oyunda yeni kazanılan başarımları döndürür. */
export function record(stats: Stats, g: GameView, now: number, key: string): { stats: Stats; unlocked: AchievementId[] } {
  if (g.phase !== 'over' || !g.winner || stats.last === key) return { stats, unlocked: [] };
  const f = facts(g);
  const tally = stats.byRole[f.role] ?? { played: 0, won: 0 };
  const previous = progress(stats, now);
  const d = previous.daily;
  const daily = { date:d.date, played:d.played+1, won:d.won+Number(f.won), survived:d.survived+Number(f.alive) };
  const bonus = (daily.played===2 ? 40 : 0) + (f.won && !d.won ? 30 : 0) + (f.alive && !d.survived ? 30 : 0);
  const id=season(now),old=stats.seasons?.[id]??{played:0,won:0,xp:0};
  const gain=30+Number(f.won)*20+Number(f.alive)*10+bonus;
  const next: Stats = {
    ...stats,
    seasons:{...stats.seasons,[id]:{played:old.played+1,won:old.won+Number(f.won),xp:old.xp+gain}},
    daily, xp: previous.xp + gain,
    games: stats.games + 1,
    wins: stats.wins + (f.won ? 1 : 0),
    survived: stats.survived + (f.alive ? 1 : 0),
    streak: f.won ? stats.streak + 1 : 0,
    bestStreak: Math.max(stats.bestStreak, f.won ? stats.streak + 1 : 0),
    saves: (stats.saves ?? 0) + (f.role === 'doktor' ? f.saves : 0),
    byRole: { ...stats.byRole, [f.role]: { played: tally.played + 1, won: tally.won + (f.won ? 1 : 0) } },
    achievements: { ...stats.achievements },
    last: key,
  };

  const earned: Record<AchievementId, boolean> = {
    first: f.won,
    untouched: f.won && f.alive,
    savior: next.saves >= 3,
    seer: f.role === 'kahin' && f.seerHit,
    vampire: f.won && ROLES[f.role].team === 'vampir',
    jester: f.won && f.role === 'soytari',
    hunter: f.role === 'avci' && f.hunterHit,
    bomber: f.role === 'bombaci' && f.bigBlast,
    guardian: f.role === 'muhafiz' && f.guards >= 1,
    trapper: f.role === 'tuzakci' && f.catches >= 2,
    killer: f.won && f.role === 'katil',
    survivor: f.won && f.role === 'hayatta',
    ghost: f.ghostDone,
    games10: next.games >= 10,
    wins10: next.wins >= 10,
    streak3: next.streak >= 3,
  };
  const unlocked: AchievementId[] = [];
  for (const id of ACHIEVEMENTS) {
    if (earned[id] && !next.achievements[id]) {
      next.achievements[id] = now;
      unlocked.push(id);
    }
  }
  return { stats: next, unlocked };
}
