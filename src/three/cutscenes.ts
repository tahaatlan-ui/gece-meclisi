import type { SoundId } from '../audio/types';
import type { NightEventKind } from '../game/events';

/**
 * Gece olaylarının animasyon senaryoları. 3D sahne bunları sırayla oynatır (Adım 4).
 * 'golge' her zaman aynı gri, aksesuarsız figürdür: kim olduğu bilgisi
 * oyuncunun telefonuna zaten gönderilmez.
 */
export type Actor = 'sen' | 'golge' | 'ev';

export type Action =
  | 'kapidanGir' | 'bicakla' | 'iyilestir' | 'yesilArtilar' | 'engelle'
  | 'tuzakKapan' | 'kalkan' | 'yelek' | 'patlama' | 'atesEt' | 'yereDus' | 'kac';

export interface Beat {
  actor: Actor;
  action: Action;
  ms: number;
}

const b = (actor: Actor, action: Action, ms: number): Beat => ({ actor, action, ms });
const enter = b('golge', 'kapidanGir', 1200);
const fall = b('sen', 'yereDus', 900);

export const CUTSCENES: Record<NightEventKind, Beat[]> = {
  blocked: [enter, b('golge', 'engelle', 1500)],
  trapped: [b('ev', 'tuzakKapan', 1200)],
  savedDoctor: [enter, b('golge', 'iyilestir', 1200), b('sen', 'yesilArtilar', 1800)],
  savedGuard: [enter, b('golge', 'kalkan', 1000), b('golge', 'kac', 900)],
  savedTrap: [enter, b('ev', 'tuzakKapan', 1200)],
  savedVest: [enter, b('golge', 'bicakla', 700), b('sen', 'yelek', 1200), b('golge', 'kac', 900)],
  died: [enter, b('golge', 'bicakla', 900), fall, b('golge', 'kac', 900)],
  diedBlast: [b('ev', 'patlama', 1600), fall],
  diedGuarding: [enter, b('golge', 'bicakla', 900), fall],
  diedByGuard: [enter, b('golge', 'bicakla', 900), fall],
  hunterShot: [enter, b('golge', 'atesEt', 800), fall],
};

/** Sahneler arasındaki boşluk (ms). Görüntü ve ses aynı değeri kullanır. */
export const EVENT_GAP = 600;

const CUES: Partial<Record<Action, SoundId>> = {
  bicakla: 'stab', yesilArtilar: 'heal', kalkan: 'shield', yelek: 'shield',
  tuzakKapan: 'trap', patlama: 'boom', atesEt: 'shot', yereDus: 'death',
};

/** Animasyonda hangi anda (ms) hangi sesin çalacağı. */
export function cutsceneCues(events: NightEventKind[]): { at: number; sound: SoundId }[] {
  const cues: { at: number; sound: SoundId }[] = [];
  let at = 0;
  for (const event of events) {
    for (const beat of CUTSCENES[event]) {
      const sound = CUES[beat.action];
      if (sound) cues.push({ at, sound });
      at += beat.ms;
    }
    at += EVENT_GAP;
  }
  return cues;
}

/** Bir oyuncunun gece sahnelerinin toplam süresi (sn). */
export const cutsceneSeconds = (events: NightEventKind[]) =>
  events.reduce((sum, e) => sum + CUTSCENES[e].reduce((s, b) => s + b.ms, 0) + EVENT_GAP, 0) / 1000;
