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
}

/** Oyuncuya gönderilen biçim: kimin yaptığı bilgisi yoktur. */
export interface NightEvent {
  kind: NightEventKind;
}

const DEATHS: NightEventKind[] = ['died', 'diedBlast', 'diedGuarding', 'diedByGuard', 'hunterShot'];

export function eventsFor(playerId: string, log: NightLogEntry[]): NightEvent[] {
  const kinds = new Set(log.filter((e) => e.target === playerId).map((e) => e.kind));
  const death = EVENT_ORDER.find((k) => DEATHS.includes(k) && kinds.has(k));
  return EVENT_ORDER
    .filter((k) => kinds.has(k))
    // Ölen oyuncuya "kurtarıldın" denmez, yalnızca tek ölüm nedeni gösterilir.
    .filter((k) => !death || (!k.startsWith('saved') && (!DEATHS.includes(k) || k === death)))
    .map((kind) => ({ kind }));
}

/**
 * Pencere sahnesinde oynayacak olaylar. Hiçbir olay iki kez gösterilmez: tuzağa yakalanman
 * köydeki yürüyüşünde görünür; sabah ise yalnızca Avcı'nın yeni atışı oynar.
 */
export const windowScenes = (kinds: NightEventKind[], dawn: boolean): NightEventKind[] =>
  kinds.filter((k) => (dawn ? k !== 'trapped' : k === 'hunterShot'));
