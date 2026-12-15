/** Oyun boyunca kurucuda biriken olaylar. Yalnızca oyun bitince herkese gönderilir. */
export type AttackResult = 'died' | 'savedDoctor' | 'savedGuard' | 'savedVest' | 'savedTrap';

export type StoryEntry = { day: number } & (
  | { t: 'attack'; actor: string; target: string; by: 'vampire' | 'serialKiller'; result: AttackResult; /** Saldırıyı boşa çıkaran: doktor, muhafız, yelek giyen ya da tuzakçı. */ saver?: string }
  | { t: 'trap' | 'block' | 'caught' | 'bomb' | 'guardDied' | 'killedByGuard' | 'hunter'; actor: string; target: string }
  | { t: 'blast'; actor: string; dead: string[] }
  | { t: 'vampireCheck' | 'traceCheck'; actor: string; target: string; yes: boolean }
  | { t: 'hang'; target: string; votes: number }
  | { t: 'noHang' }
);
