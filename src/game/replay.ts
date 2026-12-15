// Gece seçimlerinden sonra oynayan canlandırma: kendi karakterin eve gidip işini yapar, ardından
// seni ilgilendirenler gri gölge olarak gelir. Gölgelerin kim olduğu telefona hiç gönderilmez.
import type { SoundId } from '../audio/types';

export type Deed = 'visit' | 'trap' | 'heal' | 'guard' | 'seer' | 'inspect' | 'track' | 'watch' | 'block' | 'bomb' | 'bite' | 'knife';
/** Gri gölgenin kapıda yaptığı. */
export type Arrival = 'walk' | 'trapped' | 'attack' | 'block';

export type Step =
  /** Sen gidersin. `caught`: tuzağa yakalanıp orada kalırsın. */
  | { t: 'go'; house: string; deed: Deed; caught?: boolean }
  /** `house` sahibinin kapısına biri gelir. */
  | { t: 'visitor'; house: string; does: Arrival };

export const REPLAY = { walk: 2, act: 1.4, caught: 1.6, gap: 0.45 };
/** Çok kalabalık gecede sahne uzamasın. */
export const MAX_VISITORS = 4;

/** Her adımın başladığı an (sn) ve toplam süre. Gidişin ardından gölgeler art arda gelir. */
export function timeline(steps: Step[]): { starts: number[]; total: number } {
  const go = steps.find((s) => s.t === 'go');
  const after = !go || go.t !== 'go' ? 0 : go.caught ? REPLAY.walk + REPLAY.caught : REPLAY.walk * 2 + REPLAY.act;
  let n = 0;
  let total = after;
  const starts = steps.map((s) => {
    if (s.t === 'go') return 0;
    const start = after + n++ * REPLAY.gap;
    total = Math.max(total, start + REPLAY.walk * 2 + REPLAY.act);
    return start;
  });
  return { starts, total };
}

const DEED_SOUND: Partial<Record<Deed, SoundId>> = { trap: 'trap', heal: 'heal', guard: 'shield', bite: 'wings', knife: 'stab', block: 'drum', visit: 'drum', seer: 'select', inspect: 'select', watch: 'select', track: 'select', bomb: 'drum' };
const ARRIVAL_SOUND: Partial<Record<Arrival, SoundId>> = { trapped: 'trap', attack: 'wings', block: 'trap' };

export function replayCues(steps: Step[]): { at: number; sound: SoundId }[] {
  const { starts } = timeline(steps);
  return steps.flatMap((s, i) => {
    const sound = s.t === 'go' ? (s.caught ? 'trap' : DEED_SOUND[s.deed]) : ARRIVAL_SOUND[s.does];
    return sound ? [{ at: (starts[i] + REPLAY.walk) * 1000, sound }] : [];
  });
}
