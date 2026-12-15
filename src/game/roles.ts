export type Team = 'koy' | 'vampir' | 'tarafsiz';

export type RoleId =
  | 'koylu' | 'doktor' | 'kahin' | 'dedektif' | 'gozcu' | 'izsurucu'
  | 'tuzakci' | 'muhafiz' | 'avci' | 'muhtar'
  | 'vampir' | 'lider' | 'engelleyici'
  | 'soytari' | 'bombaci' | 'katil' | 'hayatta';

export type GoalId = 'koy' | 'vampir' | 'soytari' | 'sonKalan' | 'hayatta';

/** Metinler burada değil, src/i18n içinde. */
export interface RoleDef {
  team: Team;
  goal: GoalId;
  /** Gece çözümleme sırası (TASARIM.md, bölüm 5). null = gece yeteneği yok. */
  nightOrder: number | null;
  /** Lobide bu rolden en fazla kaç tane seçilebilir. */
  max: number;
}

const koy = (nightOrder: number | null, max: number): RoleDef => ({ team: 'koy', goal: 'koy', nightOrder, max });
const vamp = (nightOrder: number, max: number): RoleDef => ({ team: 'vampir', goal: 'vampir', nightOrder, max });
const tek = (goal: GoalId, nightOrder: number | null, max: number): RoleDef => ({ team: 'tarafsiz', goal, nightOrder, max });

export const ROLES: Record<RoleId, RoleDef> = {
  koylu: koy(null, 12),
  doktor: koy(5, 2),
  kahin: koy(7, 1),
  dedektif: koy(7, 2),
  gozcu: koy(7, 2),
  izsurucu: koy(7, 2),
  tuzakci: koy(1, 2),
  muhafiz: koy(5, 1),
  avci: koy(8, 2),
  muhtar: koy(null, 1),
  vampir: vamp(5, 4),
  lider: vamp(5, 1),
  engelleyici: vamp(2, 1),
  soytari: tek('soytari', null, 1),
  bombaci: tek('sonKalan', 6, 1),
  katil: tek('sonKalan', 5, 1),
  hayatta: tek('hayatta', 3, 2),
};

export type RoleCounts = Partial<Record<RoleId, number>>;

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 12;

export type RoleError =
  | { code: 'players' }
  | { code: 'roleMax'; role: RoleId; max: number }
  | { code: 'total'; total: number; players: number }
  | { code: 'noThreat' }
  | { code: 'tooManyVampires' };

/** Kurucunun lobi seçimini denetler. Boş dizi = oyun başlayabilir. */
export function validateRoles(counts: RoleCounts, players: number): RoleError[] {
  const errors: RoleError[] = [];
  if (players < MIN_PLAYERS || players > MAX_PLAYERS) errors.push({ code: 'players' });
  let total = 0;
  let vampires = 0;
  let killers = 0;
  for (const id of Object.keys(counts) as RoleId[]) {
    const n = counts[id] ?? 0;
    const role = ROLES[id];
    if (!Number.isInteger(n) || n < 0 || n > role.max) {
      errors.push({ code: 'roleMax', role: id, max: role.max });
      continue;
    }
    total += n;
    if (role.team === 'vampir') vampires += n;
    if (id === 'katil' || id === 'bombaci') killers += n;
  }
  if (total !== players) errors.push({ code: 'total', total, players });
  if (vampires + killers === 0) errors.push({ code: 'noThreat' });
  if (vampires * 2 >= players) errors.push({ code: 'tooManyVampires' });
  return errors;
}
