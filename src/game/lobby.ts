import { CHARACTER_IDS, type CharacterId } from './characters';
import { SLOT_MAX, SLOTS, type Mix, type Slot } from './deal';
import { MAX_PLAYERS } from './roles';

export const NAME_LIMIT = 16;

export interface LobbyPlayer {
  id: string;
  name: string;
  character: CharacterId;
  isHost: boolean;
  /** Kurucunun deneme için eklediği bilgisayar oyuncusu. */
  bot?: boolean;
}

export interface Lobby {
  players: LobbyPlayer[];
  mix: Mix;
  revealOnDeath: boolean;
  /** Tartışma süresi (sn). */
  daySeconds: number;
}

export type JoinError = 'full' | 'name';

export function createLobby(): Lobby {
  return { players: [], mix: { koy: 4, vampir: 1, tarafsiz: 0, rastgele: 0 }, revealOnDeath: true, daySeconds: 90 };
}

export function addPlayer(lobby: Lobby, id: string, rawName: string, isHost: boolean): Lobby | JoinError {
  const name = rawName.trim().slice(0, NAME_LIMIT);
  if (lobby.players.length >= MAX_PLAYERS) return 'full';
  const taken = lobby.players.some((p) => p.name.toLowerCase() === name.toLowerCase());
  if (!name || taken) return 'name';
  const character = CHARACTER_IDS.find((c) => !lobby.players.some((p) => p.character === c))!;
  return { ...lobby, players: [...lobby.players, { id, name, character, isHost }] };
}

/** Deneme botu ekler; rol sayıları yetmiyorsa açığı köylü tarafı kapatır. */
export function addBot(lobby: Lobby, id: string): Lobby {
  if (lobby.players.length >= MAX_PLAYERS) return lobby;
  let number = 1;
  let next = addPlayer(lobby, id, `Bot ${number}`, false);
  while (next === 'name') next = addPlayer(lobby, id, `Bot ${++number}`, false);
  if (typeof next === 'string') return lobby;
  const total = SLOTS.reduce((sum, s) => sum + next.mix[s], 0);
  const mix = total < next.players.length ? { ...next.mix, koy: Math.min(SLOT_MAX.koy, next.mix.koy + next.players.length - total) } : next.mix;
  return { ...next, mix, players: next.players.map((p) => (p.id === id ? { ...p, bot: true } : p)) };
}

/** Son eklenen botu çıkarır; rol sayısı artık fazlaysa köylü tarafını azaltır. */
export function removeBot(lobby: Lobby): Lobby {
  const bot = [...lobby.players].reverse().find((p) => p.bot);
  if (!bot) return lobby;
  const next = removePlayer(lobby, bot.id);
  const total = SLOTS.reduce((sum, s) => sum + next.mix[s], 0);
  const mix = total > next.players.length && next.mix.koy > 0 ? { ...next.mix, koy: next.mix.koy - 1 } : next.mix;
  return { ...next, mix };
}

export function removePlayer(lobby: Lobby, id: string): Lobby {
  return { ...lobby, players: lobby.players.filter((p) => p.id !== id) };
}

/** Başkasının seçtiği karakter alınamaz. */
export function pickCharacter(lobby: Lobby, id: string, character: CharacterId): Lobby {
  if (lobby.players.some((p) => p.character === character)) return lobby;
  return { ...lobby, players: lobby.players.map((p) => (p.id === id ? { ...p, character } : p)) };
}

export function setSlot(lobby: Lobby, slot: Slot, count: number): Lobby {
  const n = Math.max(0, Math.min(SLOT_MAX[slot], Math.trunc(count)));
  return { ...lobby, mix: { ...lobby.mix, [slot]: n } };
}

export const DAY_OPTIONS = [60, 90, 120, 180, 240, 300];

export function setDaySeconds(lobby: Lobby, seconds: number): Lobby {
  return DAY_OPTIONS.includes(seconds) ? { ...lobby, daySeconds: seconds } : lobby;
}
