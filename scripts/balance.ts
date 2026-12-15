// Denge raporu: botlar birbirine karşı yüzlerce oyun oynar, hangi rol/takım fazla güçlü ölçülür.
// Kullanım: tsx scripts/balance.ts [oyunSayısı=200] [easy|normal|hard=hard]
import { Game } from '../src/game/engine';
import { BotBrain, BotTable, type BotLevel } from '../src/game/bot';
import { dealRoles, presetMix, type Preset } from '../src/game/deal';
import { ROLES, type RoleId, type Team } from '../src/game/roles';
import { DEFAULT_LOOKS } from '../src/game/characters';
import type { LobbyPlayer } from '../src/game/lobby';

const GAMES = Number(process.argv[2] ?? 200);
const LEVEL = (process.argv[3] ?? 'hard') as BotLevel;
/** Gerçek oyuncuların sohbette sezgisi: köylü bot başına gün başına gerçek bir vampirden şüphelenme olasılığı. */
const INTUITION = Number(process.argv[4] ?? 0.3);

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Result {
  n: number;
  preset: Preset;
  winner: string;
  days: number;
  roles: { role: RoleId; won: boolean; alive: boolean }[];
  story: Record<string, number>;
}

function vampireIds(game: Game): string[] {
  // Hile yalnızca ölçüm içindir: gerçek roller kurucu görünümünden değil, oyunun kendisinden okunur.
  const all = (game as unknown as { players: { id: string; role: RoleId }[] }).players;
  return all.filter((p) => ROLES[p.role].team === 'vampir').map((p) => p.id);
}

function play(n: number, preset: Preset, seed: number, intuition = INTUITION): Result {
  const rnd = mulberry(seed);
  let clock = 1;
  const people: LobbyPlayer[] = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `O${i}`, character: DEFAULT_LOOKS[i], isHost: i === 0 }));
  const game = new Game(people, dealRoles(presetMix(n, preset), rnd), true, () => clock, rnd, 90_000);
  const table = new BotTable();
  const vampires = () => game.viewFor('p0').players.length ? vampireIds(game) : [];
  const brains = new Map(people.map((p) => [p.id, new BotBrain(LEVEL, rnd, table, intuition > 0 ? { chance: intuition, vampires } : undefined)]));

  for (let guard = 0; guard < 400 && game.phase !== 'over'; guard++) {
    // Herkes o aşamada yapabileceğini yapana kadar dönülür; sonra süre dolar.
    let acted = true;
    while (acted && (game.phase as string) !== 'over') {
      acted = false;
      const order = people.map((p) => p.id).sort(() => rnd() - 0.5);
      for (const id of order) {
        const view = game.viewFor(id);
        brains.get(id)!.observe(view);
        if (!view.action || view.action.done) continue;
        const choice = brains.get(id)!.decide(view);
        if (choice !== undefined && game.act(id, choice, view.phase, view.day)) acted = true;
      }
    }
    if ((game.phase as string) === 'over') break;
    clock += game.viewFor('p0').remaining + 1;
    game.tick();
  }

  const end = game.viewFor('p0');
  const story: Record<string, number> = {};
  const bump = (k: string) => { story[k] = (story[k] ?? 0) + 1; };
  for (const e of end.story ?? []) {
    if (e.t === 'attack') bump(`saldırı:${e.by === 'vampire' ? 'vampir' : 'katil'}:${e.result}`);
    else if (e.t === 'hang') {
      const role = end.players.find((p) => p.id === e.target)!.role!;
      bump(`asıldı:${ROLES[role].team}`);
    } else if (e.t === 'noHang') bump('asılmadı');
    else bump(e.t);
  }
  return {
    n, preset, winner: end.winner ?? 'bitmedi', days: end.day,
    roles: end.players.map((p) => ({ role: p.role!, won: end.winnerIds.includes(p.id), alive: p.alive })),
    story,
  };
}

const pct = (x: number, n: number) => (n ? `${Math.round((100 * x) / n)}%` : '-').padStart(4);
const results: Result[] = [];
let seed = 1;
for (const preset of ['balanced', 'surprise'] as const) {
  for (let n = 5; n <= 12; n++) {
    for (let i = 0; i < GAMES; i++) results.push(play(n, preset, seed++));
  }
}

const out: string[] = [];
const log = (s = '') => { out.push(s); console.log(s); };
log(`# Denge raporu (${LEVEL} botlar, sezgi ${INTUITION}, her ayarda ${GAMES} oyun, toplam ${results.length})\n`);

log('## Sezgi duyarlılığı (köy kazanma oranı)');
log('| sezgi | dengeli | sürpriz |');
log('|---|---|---|');
for (const x of [0, 0.15, 0.3, 0.5, 0.8]) {
  const rate = (preset: Preset) => {
    let w = 0, c = 0;
    for (let n = 5; n <= 12; n++) for (let i = 0; i < Math.max(10, GAMES / 4); i++) { c++; if (play(n, preset, 900000 + c, x).winner === 'koy') w++; }
    return pct(w, c);
  };
  log(`| ${x} | ${rate('balanced')} | ${rate('surprise')} |`);
}
log();

log('## Kazanan (oyuncu sayısına göre)');
log('| mod | oyuncu | köy | vampir | seri katil | bombacı | berabere | ort. gün |');
log('|---|---|---|---|---|---|---|---|');
for (const preset of ['balanced', 'surprise']) {
  for (let n = 5; n <= 12; n++) {
    const rs = results.filter((r) => r.n === n && r.preset === preset);
    const w = (k: string) => pct(rs.filter((r) => r.winner === k).length, rs.length);
    const days = (rs.reduce((s, r) => s + r.days, 0) / rs.length).toFixed(1);
    log(`| ${preset} | ${n} | ${w('koy')} | ${w('vampir')} | ${w('katil')} | ${w('bombaci')} | ${w('draw')} | ${days} |`);
  }
}

const all = results;
const team = (t: Team) => all.filter((r) => r.winner === (t === 'koy' ? 'koy' : t === 'vampir' ? 'vampir' : 'x')).length;
log(`\nGenel: köy ${pct(team('koy'), all.length)}, vampir ${pct(team('vampir'), all.length)}, ` +
  `katil ${pct(all.filter((r) => r.winner === 'katil').length, all.length)}, bombacı ${pct(all.filter((r) => r.winner === 'bombaci').length, all.length)}, ` +
  `berabere ${pct(all.filter((r) => r.winner === 'draw').length, all.length)}`);

log('\n## Rol başına (oyunda bulunduğu oyunlardaki kazanma / hayatta kalma)');
log('| rol | takım | oyun | kazanma | hayatta |');
log('|---|---|---|---|---|');
const flags: string[] = [];
const byRole = new Map<RoleId, { n: number; won: number; alive: number }>();
for (const r of all) for (const p of r.roles) {
  const e = byRole.get(p.role) ?? { n: 0, won: 0, alive: 0 };
  e.n++; if (p.won) e.won++; if (p.alive) e.alive++;
  byRole.set(p.role, e);
}
const teamRate = new Map<Team, { n: number; won: number }>();
for (const [role, e] of byRole) {
  const t = ROLES[role].team;
  const x = teamRate.get(t) ?? { n: 0, won: 0 };
  x.n += e.n; x.won += e.won; teamRate.set(t, x);
}
for (const [role, e] of [...byRole].sort((a, b) => ROLES[a[0]].team.localeCompare(ROLES[b[0]].team))) {
  const t = ROLES[role].team;
  const base = teamRate.get(t)!;
  const rate = e.won / e.n;
  const diff = rate - base.won / base.n;
  log(`| ${role} | ${t} | ${e.n} | ${pct(e.won, e.n)} | ${pct(e.alive, e.n)} |`);
  if (t === 'tarafsiz') {
    if (rate > 0.45) flags.push(`${role}: kazanma ${pct(e.won, e.n).trim()} (çok yüksek)`);
    if (rate < 0.05) flags.push(`${role}: kazanma ${pct(e.won, e.n).trim()} (neredeyse hiç kazanamıyor)`);
  } else if (Math.abs(diff) > 0.1) flags.push(`${role}: takımının ortalamasından ${(diff * 100).toFixed(0)} puan ${diff > 0 ? 'iyi' : 'kötü'}`);
}

log('\n## Olay sayıları (oyun başına ortalama)');
const keys = new Set<string>();
for (const r of all) for (const k of Object.keys(r.story)) keys.add(k);
log('| olay | oyun başına |');
log('|---|---|');
for (const k of [...keys].sort()) {
  log(`| ${k} | ${(all.reduce((s, r) => s + (r.story[k] ?? 0), 0) / all.length).toFixed(2)} |`);
}

const kv = (preset: string) => {
  const rs = results.filter((r) => r.preset === preset);
  return rs.filter((r) => r.winner === 'koy').length / rs.length;
};
if (kv('balanced') > 0.62 || kv('balanced') < 0.38) flags.push(`dengeli modda köy ${(kv('balanced') * 100).toFixed(0)}% kazanıyor (hedef 40-60)`);
if (kv('surprise') > 0.65 || kv('surprise') < 0.35) flags.push(`sürpriz modda köy ${(kv('surprise') * 100).toFixed(0)}% kazanıyor (hedef 35-65)`);
log('\n## Uyarılar');
log(flags.length ? flags.map((f) => `- ${f}`).join('\n') : '- yok');

import { writeFileSync } from 'fs';
writeFileSync(`balance-${LEVEL}.md`, out.join('\n') + '\n');
