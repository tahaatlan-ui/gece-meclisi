export const NOTE_LIMIT = 500;

export type DeathCause = 'serialKiller' | 'vampire' | 'hanged' | 'bomb' | 'guard' | 'hunter';

/** Ölüler notunu değiştiremez. */
export function editNote(note: string, text: string, alive: boolean): string {
  return alive ? text.slice(0, NOTE_LIMIT) : note;
}

/**
 * Kurucu telefonda çalışır. Not yalnızca asılan oyuncununkiyse köye açılır;
 * başka bir şekilde ölenin notu gizli kalır. Boş = gösterilecek bir şey yok.
 */
export function revealedNote(note: string, causes: DeathCause[]): string {
  // Asılarak ölmüş olmalı: gece ölüp sonradan eklenen nedenler sayılmaz.
  return causes[0] === 'hanged' ? note.trim() : '';
}
