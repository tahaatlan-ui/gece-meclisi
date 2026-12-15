/** Hayalet görevleri: ölenler köyü ürpertir. Etki yalnızca görseldir; oyunun sonucunu değiştirmez. */
export const LAMP_COUNT = 7;
/** Bir fener bu kadar süre sönük kalır (ms). */
export const LAMP_OFF_MS = 25_000;
/** Aynı hayalet iki görev arasında bekler (ms). */
export const GHOST_COOLDOWN_MS = 6_000;
export const LAMP_GOAL = 2;
export const BELL_GOAL = 1;

export type GhostKind = 'lamp' | 'bell';
export interface GhostProgress { lamp: number; bell: number }
