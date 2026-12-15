import type { SoundId } from '../audio/types';
import type { NightEventKind } from '../game/events';

/**
 * Gece olaylarının animasyon senaryoları. 3D sahne bunları sırayla oynatır (Adım 4).
 * 'golge' her zaman aynı gri, aksesuarsız figürdür: kim olduğu bilgisi
 * oyuncunun telefonuna zaten gönderilmez.
 */
export type Actor = 'sen' | 'golge' | 'ev';

export type Action =
  | 'yarasalar' | 'belir' | 'isir' | 'dagil' | 'ruh'
  | 'kapidanGir' | 'iyilestir' | 'yesilArtilar' | 'engelle'
  | 'tuzakKapan' | 'kalkan' | 'yelek' | 'patlama' | 'atesEt' | 'yereDus' | 'kac';

export interface Beat {
  actor: Actor;
  action: Action;
  ms: number;
}

const b = (actor: Actor, action: Action, ms: number): Beat => ({ actor, action, ms });
const enter = b('golge', 'kapidanGir', 1200);
const fall = b('sen', 'yereDus', 900);
const soul = b('sen', 'ruh', 1100);
/** Vampir baskını: yarasalar dolar, arkanda pelerinli gölge yükselir. */
const swarm = [b('golge', 'yarasalar', 1300), b('golge', 'belir', 1000)];
const bite = b('golge', 'isir', 1300);
const flee = b('golge', 'dagil', 1000);

export const CUTSCENES: Record<NightEventKind, Beat[]> = {
  blocked: [enter, b('golge', 'engelle', 1500)],
  trapped: [b('ev', 'tuzakKapan', 1300)],
  savedDoctor: [enter, b('golge', 'iyilestir', 1200), b('sen', 'yesilArtilar', 1800)],
  savedGuard: [...swarm, b('golge', 'kalkan', 1100), flee],
  savedTrap: [...swarm, b('ev', 'tuzakKapan', 1300), flee],
  savedVest: [...swarm, bite, b('sen', 'yelek', 1200), flee],
  died: [...swarm, bite, fall, flee, soul],
  diedBlast: [b('ev', 'patlama', 1600), fall, soul],
  diedGuarding: [...swarm, bite, fall, soul],
  diedByGuard: [...swarm, bite, fall, soul],
  hunterShot: [enter, b('golge', 'atesEt', 800), fall, soul],
};

/** Sahneler arasındaki boşluk (ms). Görüntü ve ses aynı değeri kullanır. */
export const EVENT_GAP = 600;

const CUES: Partial<Record<Action, SoundId>> = {
  yarasalar: 'wings', isir: 'bite', dagil: 'wings', yesilArtilar: 'heal', kalkan: 'shield', yelek: 'shield',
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
