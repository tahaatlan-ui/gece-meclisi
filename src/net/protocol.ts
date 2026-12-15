import { parseLook, type CharacterId } from '../game/characters';
import type { GameView, Phase } from '../game/engine';
import type { JoinError, Lobby } from '../game/lobby';
import type { GhostKind } from '../game/ghost';

export const PROTOCOL_VERSION = 16;
export const PORT = 47800;
export const PING_MS = 3000;
export const TIMEOUT_MS = 10000;
/** Kurucudan gelen oyun durumu (sohbet + notlar) büyük olabilir. */
export const MAX_HOST_LINE = 512 * 1024;
const MAX_LINE = 64 * 1024;

export type ClientMessage =
  | { t: 'join'; v: number; name: string; token?: string }
  | { t: 'act'; target: string | null; phase: Phase; day: number }
  | { t: 'chat'; text: string }
  | { t: 'note'; text: string }
  | { t: 'ghost'; kind: GhostKind }
  | { t: 'character'; id: CharacterId }
  | { t: 'ping' };

export type RejectCode = JoinError | 'version' | 'started';

export type HostMessage =
  | { t: 'welcome'; you: string; token: string }
  | { t: 'game'; game: GameView }
  | { t: 'lobby'; lobby: Lobby }
  | { t: 'reject'; code: RejectCode }
  | { t: 'pong' };

/**
 * Satır başına bir JSON. Türkçe harfler \uXXXX olarak gönderilir; böylece
 * TCP paketi bir harfin ortasından bölünse de metin bozulmaz.
 */
export function encode(message: ClientMessage | HostMessage): string {
  const json = JSON.stringify(message).replace(
    /[\u007f-￿]/g,
    (ch) => '\\u' + ('000' + ch.charCodeAt(0).toString(16)).slice(-4),
  );
  return json + '\n';
}

export class LineDecoder {
  private buffer = '';

  constructor(private limit = MAX_LINE) {}

  /** Tamamlanan mesajları döndürür. Bozuk veya aşırı büyük veride hata fırlatır. */
  push(chunk: string): unknown[] {
    this.buffer += chunk;
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop() ?? '';
    if (this.buffer.length > this.limit) throw new Error('line too long');
    return lines.filter(Boolean).map((line) => JSON.parse(line));
  }
}

/** Ağdan gelen istemci verisine güvenilmez. */
export function parseClientMessage(data: unknown): ClientMessage | null {
  if (typeof data !== 'object' || data === null) return null;
  const m = data as Record<string, unknown>;
  if (m.t === 'ping') return { t: 'ping' };
  if (m.t === 'join' && typeof m.name === 'string' && typeof m.v === 'number') {
    return { t: 'join', v: m.v, name: m.name, token: typeof m.token === 'string' ? m.token : undefined };
  }
  if (m.t === 'chat' && typeof m.text === 'string') return { t: 'chat', text: m.text };
  if (m.t === 'note' && typeof m.text === 'string') {
    return { t: 'note', text: m.text };
  }
  if (m.t === 'act' && (m.target === null || typeof m.target === 'string') &&
      typeof m.phase === 'string' && typeof m.day === 'number') {
    return { t: 'act', target: m.target, phase: m.phase as Phase, day: m.day };
  }
  if (m.t === 'ghost' && (m.kind === 'lamp' || m.kind === 'bell')) return { t: 'ghost', kind: m.kind };
  if (m.t === 'character' && parseLook(m.id)) {
    return { t: 'character', id: m.id as CharacterId };
  }
  return null;
}
