// Kurucu yalnızca takım sayılarını seçer; hangi rollerin oyunda olacağı burada kurayla belirlenir.
import { MAX_PLAYERS, MIN_PLAYERS, ROLES, type RoleCounts, type RoleId, type Team } from './roles';

export type Slot = Team | 'rastgele';
export const SLOTS: Slot[] = ['koy', 'vampir', 'tarafsiz', 'rastgele'];
export type Mix = Record<Slot, number>;

export type MixError =
  | { code: 'players' }
  | { code: 'total'; total: number; players: number }
  | { code: 'noThreat' }
  | { code: 'tooManyVampires' };

const ids = Object.keys(ROLES) as RoleId[];
const capacity = (team: Team) => ids.filter((r) => ROLES[r].team === team).reduce((sum, r) => sum + ROLES[r].max, 0);

/** Bir takımdan en fazla kaç kişi seçilebilir. */
export const SLOT_MAX: Mix = { koy: MAX_PLAYERS, vampir: 5, tarafsiz: capacity('tarafsiz'), rastgele: MAX_PLAYERS };

/** Boş dizi = oyun başlayabilir. */
export function validateMix(mix: Mix, players: number): MixError[] {
  const errors: MixError[] = [];
  if (players < MIN_PLAYERS || players > MAX_PLAYERS) errors.push({ code: 'players' });
  const total = SLOTS.reduce((sum, s) => sum + mix[s], 0);
  if (total !== players) errors.push({ code: 'total', total, players });
  if (mix.vampir < 1) errors.push({ code: 'noThreat' });
  if (mix.vampir * 2 >= players) errors.push({ code: 'tooManyVampires' });
  return errors;
}

// Köyde düz köylü diğerlerinden sık çıksın.
const WEIGHT: Partial<Record<RoleId, number>> = { koylu: 3, vampir: 2 };
const TEAM_ODDS: Record<Team, number> = { koy: 0.6, vampir: 0.2, tarafsiz: 0.2 };

function pick<T>(items: T[], weight: (item: T) => number, random: () => number): T {
  let left = random() * items.reduce((sum, i) => sum + weight(i), 0);
  return items.find((i) => (left -= weight(i)) < 0) ?? items[items.length - 1];
}

/** Takım sayılarını rollere çevirir. Vampirler her durumda oyuncuların yarısından az kalır. */
export function dealRoles(mix: Mix, random: () => number = Math.random): RoleCounts {
  const players = SLOTS.reduce((sum, s) => sum + mix[s], 0);
  const vampireLimit = Math.min(SLOT_MAX.vampir, Math.floor((players - 1) / 2));
  const counts: RoleCounts = {};
  let vampires = 0;
  const open = (team: Team) => ids.filter((r) => ROLES[r].team === team && (counts[r] ?? 0) < ROLES[r].max);
  const draw = (team: Team) => {
    const role = pick(open(team), (r) => WEIGHT[r] ?? 1, random);
    counts[role] = (counts[role] ?? 0) + 1;
    if (team === 'vampir') vampires++;
  };

  for (let i = 0; i < mix.vampir; i++) draw('vampir');
  for (let i = 0; i < mix.tarafsiz; i++) draw('tarafsiz');
  for (let i = 0; i < mix.koy; i++) draw('koy');
  for (let i = 0; i < mix.rastgele; i++) {
    const teams = (Object.keys(TEAM_ODDS) as Team[])
      .filter((t) => open(t).length > 0 && (t !== 'vampir' || vampires < vampireLimit));
    draw(pick(teams, (t) => TEAM_ODDS[t], random));
  }
  return counts;
}
