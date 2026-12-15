import { CHARACTER_IDS, type CharacterId } from './characters';
import { MAX_PLAYERS, ROLES, type RoleCounts, type RoleId } from './roles';

export const NAME_LIMIT = 16;

export interface LobbyPlayer {
  id: string;
  name: string;
  character: CharacterId;
  isHost: boolean;
}

export interface Lobby {
  players: LobbyPlayer[];
  roles: RoleCounts;
  revealOnDeath: boolean;
}

export type JoinError = 'full' | 'name';

export function createLobby(): Lobby {
  return { players: [], roles: { vampir: 1, doktor: 1, kahin: 1, koylu: 2 }, revealOnDeath: true };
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

export function setRoleCount(lobby: Lobby, role: RoleId, count: number): Lobby {
  const n = Math.max(0, Math.min(ROLES[role].max, Math.trunc(count)));
  return { ...lobby, roles: { ...lobby.roles, [role]: n } };
}
