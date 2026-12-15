/** Gösterim sırası bu dizideki sıradır. */
export const EVENT_ORDER = [
  'blocked', 'trapped',
  'savedDoctor', 'savedGuard', 'savedTrap', 'savedVest',
  'died', 'diedBlast', 'diedGuarding', 'diedByGuard', 'hunterShot',
] as const;

export type NightEventKind = (typeof EVENT_ORDER)[number];

/** Yalnızca kurucuda tutulur. `actor` asla ağdan gönderilmez. */
export interface NightLogEntry {
  kind: NightEventKind;
  target: string;
  actor?: string;
  /** Saldırgan Seri Katil: pencerede yarasa değil bıçak görünür. */
  blade?: boolean;
  /** Saldırgan, Muhafız'ın vurduğu saldırgandır (Doktor onu kurtardıysa). */
  shot?: boolean;
}

/** Oyuncuya gönderilen biçim: kimin yaptığı bilgisi yoktur. */
export interface NightEvent {
  kind: NightEventKind;
  blade?: boolean;
  shot?: boolean;
  /** Hem Vampir hem Seri Katil saldırdı. */
  both?: boolean;
}

const DEATHS: NightEventKind[] = ['died', 'diedBlast', 'diedGuarding', 'diedByGuard', 'hunterShot'];

const BOTH: NightEventKind[] = ['died', 'savedGuard', 'savedTrap', 'savedVest', 'diedGuarding'];

export function eventsFor(playerId: string, log: NightLogEntry[]): NightEvent[] {
  const mine = log.filter((e) => e.target === playerId);
  const kinds = new Set(mine.map((e) => e.kind));
  const death = EVENT_ORDER.find((k) => DEATHS.includes(k) && kinds.has(k));
  return EVENT_ORDER
    .filter((k) => kinds.has(k))
    // Ölen oyuncuya "kurtarıldın" denmez, yalnızca tek ölüm nedeni gösterilir.
    .filter((k) => !death || (!k.startsWith('saved') && (!DEATHS.includes(k) || k === death)))
    .flatMap((kind): NightEvent[] => {
      const of = mine.filter((e) => e.kind === kind);
      const blade = of.some((e) => e.blade), vamp = of.some((e) => !e.blade);
      // Vampir ve Seri Katil aynı eve geldiyse iki saldırı da sırayla oynar (Doktor tek kez iyileştirir).
      if (blade && vamp && (BOTH.includes(kind) || kind === 'savedDoctor')) {
        return kind === 'savedDoctor' ? [{ kind, blade: true, both: true }] : [{ kind }, { kind, blade: true }];
      }
      return [{ kind, ...(blade && { blade: true }), ...(of.some((e) => e.shot) && { shot: true }) }];
    });
}

/** Pencere sahnesinin adı: Seri Katil'in saldırıları ayrı sahneyle oynar. */
export type SceneId = NightEventKind | 'bladeDied' | 'bladeGuard' | 'bladeTrap' | 'bladeVest' | 'bladeGuarding' | 'bladeDoctor' | 'vampireHit' | 'guardDoctor';
const BLADE: Partial<Record<NightEventKind, SceneId>> = {
  died: 'bladeDied', savedGuard: 'bladeGuard', savedTrap: 'bladeTrap', savedVest: 'bladeVest', diedGuarding: 'bladeGuarding', savedDoctor: 'bladeDoctor',
};

/**
 * Pencere sahnesinde oynayacak sahneler. Hiçbir olay iki kez gösterilmez: tuzağa yakalanman
 * köydeki yürüyüşünde görünür; sabah ise yalnızca Avcı'nın yeni atışı oynar.
 */
export const windowScenes = (events: NightEvent[], dawn: boolean): SceneId[] =>
  events.filter((e) => (dawn ? e.kind !== 'trapped' : e.kind === 'hunterShot'))
    .flatMap((e): SceneId[] => {
      if (e.kind === 'savedDoctor' && e.both) return ['vampireHit', 'bladeDoctor'];
      if (e.kind === 'savedDoctor' && e.shot) return ['guardDoctor'];
      return [(e.blade && BLADE[e.kind]) || e.kind];
    });
