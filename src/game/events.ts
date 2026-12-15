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
}

/** Oyuncuya gönderilen biçim: kimin yaptığı bilgisi yoktur. */
export interface NightEvent {
  kind: NightEventKind;
  blade?: boolean;
}

const DEATHS: NightEventKind[] = ['died', 'diedBlast', 'diedGuarding', 'diedByGuard', 'hunterShot'];

export function eventsFor(playerId: string, log: NightLogEntry[]): NightEvent[] {
  const kinds = new Set(log.filter((e) => e.target === playerId).map((e) => e.kind));
  const death = EVENT_ORDER.find((k) => DEATHS.includes(k) && kinds.has(k));
  return EVENT_ORDER
    .filter((k) => kinds.has(k))
    // Ölen oyuncuya "kurtarıldın" denmez, yalnızca tek ölüm nedeni gösterilir.
    .filter((k) => !death || (!k.startsWith('saved') && (!DEATHS.includes(k) || k === death)))
    .map((kind) => ({ kind, ...(log.some((e) => e.target === playerId && e.kind === kind && e.blade) && { blade: true }) }));
}

/** Pencere sahnesinin adı: Seri Katil'in saldırıları ayrı sahneyle oynar. */
export type SceneId = NightEventKind | 'bladeDied' | 'bladeGuard' | 'bladeTrap' | 'bladeVest' | 'bladeGuarding' | 'bladeDoctor';
const BLADE: Partial<Record<NightEventKind, SceneId>> = {
  died: 'bladeDied', savedGuard: 'bladeGuard', savedTrap: 'bladeTrap', savedVest: 'bladeVest', diedGuarding: 'bladeGuarding', savedDoctor: 'bladeDoctor',
};

/**
 * Pencere sahnesinde oynayacak sahneler. Hiçbir olay iki kez gösterilmez: tuzağa yakalanman
 * köydeki yürüyüşünde görünür; sabah ise yalnızca Avcı'nın yeni atışı oynar.
 */
export const windowScenes = (events: NightEvent[], dawn: boolean): SceneId[] =>
  events.filter((e) => (dawn ? e.kind !== 'trapped' : e.kind === 'hunterShot'))
    .map((e) => (e.blade && BLADE[e.kind]) || e.kind);
