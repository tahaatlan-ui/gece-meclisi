export const NOTE_LIMIT = 500;

export type DeathCause = 'serialKiller' | 'vampire' | 'hanged' | 'bomb' | 'guard' | 'hunter';

/** Notu gizli tutan ölüm nedenleri. Kural değişirse yalnızca bu satır değişir. */
const HIDES_NOTE: DeathCause[] = ['serialKiller'];

/** Ölüler notunu değiştiremez. */
export function editNote(current: string, next: string, alive: boolean): string {
  return alive ? next.slice(0, NOTE_LIMIT) : current;
}

/**
 * Kurucu telefonda çalışır. Köye gönderilecek notu döndürür, yoksa null.
 * `causes`: oyuncuyu öldüren şeyler; yaşıyorsa boş dizi.
 */
export function revealedNote(note: string, causes: DeathCause[]): string | null {
  if (causes.length === 0 || causes.some((c) => HIDES_NOTE.includes(c))) return null;
  return note.trim() || null;
}
