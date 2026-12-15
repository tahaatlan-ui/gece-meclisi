import { DEFAULT_LOOKS, parseLook, type CharacterId } from './characters';
import { SLOT_MAX, SLOTS, type Mix, type Slot } from './deal';
import { MAX_PLAYERS } from './roles';
import type { BotLevel } from './bot';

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
  /** Hazır maç şablonu: gece ve oylama süresini belirler. */
  pace: Pace;
  /** Botların oyun gücü. */
  botLevel: BotLevel;
}

export type Pace = 'short' | 'normal' | 'long';
export const PACES: Pace[] = ['short', 'normal', 'long'];
/** Süreler saniye. Tartışma süresi sonradan ayrıca değiştirilebilir. */
export const PACE_TIMES: Record<Pace, { day: number; night: number; vote: number }> = {
  short: { day: 60, night: 20, vote: 20 },
  normal: { day: 90, night: 30, vote: 30 },
  long: { day: 180, night: 40, vote: 45 },
};

export type JoinError = 'full' | 'name';

const total = (mix: Mix) => SLOTS.reduce((sum, s) => sum + mix[s], 0);

export function createLobby(): Lobby {
  return { players: [], mix: { koy: 0, vampir: 0, tarafsiz: 0, rastgele: 0 }, revealOnDeath: true, daySeconds: 90, pace: 'normal', botLevel: 'normal' };
}

export function addPlayer(lobby: Lobby, id: string, rawName: string, isHost: boolean): Lobby | JoinError {
  const name = rawName.trim().slice(0, NAME_LIMIT);
  if (lobby.players.length >= MAX_PLAYERS) return 'full';
  const taken = lobby.players.some((p) => p.name.toLowerCase() === name.toLowerCase());
  if (!name || taken) return 'name';
  const used = new Set(lobby.players.map((p) => parseLook(p.character)!.top));
  const character = DEFAULT_LOOKS.find((c) => !used.has(parseLook(c)!.top)) ?? DEFAULT_LOOKS[lobby.players.length % DEFAULT_LOOKS.length];
  // Dağılım doluysa yeni gelene de rol ayrılır: ilki vampir, sonrakiler köy.
  const full = total(lobby.mix) === lobby.players.length;
  const slot: Slot = lobby.mix.vampir === 0 ? 'vampir' : 'koy';
  const mix = full ? { ...lobby.mix, [slot]: Math.min(SLOT_MAX[slot], lobby.mix[slot] + 1) } : lobby.mix;
  return { ...lobby, mix, players: [...lobby.players, { id, name, character, isHost }] };
}

/** Deneme botu ekler. */
export function addBot(lobby: Lobby, id: string): Lobby {
  if (lobby.players.length >= MAX_PLAYERS) return lobby;
  let number = 1;
  let next = addPlayer(lobby, id, `Bot ${number}`, false);
  while (next === 'name') next = addPlayer(lobby, id, `Bot ${++number}`, false);
  if (typeof next === 'string') return lobby;
  return { ...next, players: next.players.map((p) => (p.id === id ? { ...p, bot: true } : p)) };
}

/** Son eklenen botu çıkarır. */
export function removeBot(lobby: Lobby): Lobby {
  const bot = [...lobby.players].reverse().find((p) => p.bot);
  return bot ? removePlayer(lobby, bot.id) : lobby;
}

export function removePlayer(lobby: Lobby, id: string): Lobby {
  const players = lobby.players.filter((p) => p.id !== id);
  // Rol sayısı kalan oyuncudan fazla olamaz.
  const mix = { ...lobby.mix };
  for (const slot of ['koy', 'rastgele', 'tarafsiz', 'vampir'] as Slot[]) {
    mix[slot] -= Math.max(0, Math.min(mix[slot], total(mix) - players.length));
  }
  return { ...lobby, mix, players };
}

/** Herkes dilediği gibi giyinir; kimlik evlerin üstündeki isimdir. */
export function pickCharacter(lobby: Lobby, id: string, character: CharacterId): Lobby {
  return { ...lobby, players: lobby.players.map((p) => (p.id === id ? { ...p, character } : p)) };
}

/** Toplam rol sayısı odadaki oyuncu sayısını geçemez. */
export function setSlot(lobby: Lobby, slot: Slot, count: number): Lobby {
  const room = lobby.players.length - (total(lobby.mix) - lobby.mix[slot]);
  const n = Math.max(0, Math.min(SLOT_MAX[slot], room, Math.trunc(count)));
  return { ...lobby, mix: { ...lobby.mix, [slot]: n } };
}

export const DAY_OPTIONS = [60, 90, 120, 180, 240, 300];

export function setDaySeconds(lobby: Lobby, seconds: number): Lobby {
  return DAY_OPTIONS.includes(seconds) ? { ...lobby, daySeconds: seconds } : lobby;
}

export function setPace(lobby: Lobby, pace: Pace): Lobby {
  return PACES.includes(pace) ? { ...lobby, pace, daySeconds: PACE_TIMES[pace].day } : lobby;
}

export function setBotLevel(lobby: Lobby, botLevel: BotLevel): Lobby {
  return { ...lobby, botLevel };
}
