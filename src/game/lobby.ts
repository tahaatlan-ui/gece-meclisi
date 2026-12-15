import { CHARACTER_IDS, type CharacterId } from './characters';
import { SLOT_MAX, type Mix, type Slot } from './deal';
import { MAX_PLAYERS } from './roles';

export const NAME_LIMIT = 16;

export interface LobbyPlayer {
  id: string;
  name: string;
  character: CharacterId;
  isHost: boolean;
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
