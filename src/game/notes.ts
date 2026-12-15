import type { LobbyPlayer } from './lobby';

export const NOTE_LIMIT = 500;
export const PERSON_NOTE_LIMIT = 200;

export type DeathCause = 'serialKiller' | 'vampire' | 'hanged' | 'bomb' | 'guard' | 'hunter';

/** Anahtar: hakkında not alınan oyuncunun id'si; '' = genel not. */
export type Notes = Record<string, string>;

export interface NoteLine {
  /** null = genel not. */
  about: LobbyPlayer['id'] | null;
  text: string;
}

/** Ölüler notunu değiştiremez. */
export function editNote(notes: Notes, about: string, text: string, alive: boolean): Notes {
  return alive ? { ...notes, [about]: text.slice(0, about ? PERSON_NOTE_LIMIT : NOTE_LIMIT) } : notes;
}

/**
 * Kurucu telefonda çalışır. Notlar yalnızca asılan oyuncununkiyse köye açılır;
 * başka bir şekilde ölenin notu gizli kalır. Boş dizi = gösterilecek bir şey yok.
 */
export function revealedNotes(notes: Notes, causes: DeathCause[]): NoteLine[] {
  // Asılarak ölmüş olmalı: gece ölüp sonradan eklenen nedenler sayılmaz.
  if (causes[0] !== 'hanged') return [];
  return Object.entries(notes)
    .filter(([, text]) => text.trim())
    .map(([about, text]) => ({ about: about || null, text: text.trim() }))
    .sort((a, b) => (a.about === null ? -1 : b.about === null ? 1 : 0));
}
