import type { SoundId } from '../audio/types';
import type { SceneId } from '../game/events';

/**
 * Gece olaylarının animasyon senaryoları. 3D sahne bunları sırayla oynatır (Adım 4).
 * 'golge' her zaman aynı gri, aksesuarsız figürdür: kim olduğu bilgisi
 * oyuncunun telefonuna zaten gönderilmez.
 */
export type Actor = 'sen' | 'golge' | 'ev';

export type Action =
  | 'yarasalar' | 'belir' | 'isir' | 'dagil' | 'ruh'
  | 'kapidanGir' | 'iyilestir' | 'yesilArtilar' | 'engelle'
  | 'tuzakKapan' | 'kalkan' | 'yelek' | 'patlama' | 'atesEt' | 'yereDus' | 'kac'
  | 'kalk' | 'sinsi' | 'kaldir' | 'sapla' | 'vur';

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

/** Seri Katil: yarasa yok; maskeli gölge sessizce yaklaşır ve bıçağını kaldırır. */
const creep = [b('golge', 'sinsi', 1800), b('golge', 'kaldir', 1000)];
const stab = b('golge', 'sapla', 1100);

export const CUTSCENES: Record<SceneId, Beat[]> = {
  bladeDied: [...creep, stab, fall, b('golge', 'kac', 900), soul],
  bladeDoctor: [...creep, stab, fall, b('golge', 'kac', 900), enter, b('golge', 'iyilestir', 1200), b('sen', 'yesilArtilar', 1800), b('sen', 'kalk', 1000)],
  vampireHit: [...swarm, bite, fall, flee],
  guardDoctor: [enter, b('golge', 'vur', 900), fall, b('golge', 'kac', 900), enter, b('golge', 'iyilestir', 1200), b('sen', 'yesilArtilar', 1800), b('sen', 'kalk', 1000)],
  bladeGuard: [...creep, b('golge', 'kalkan', 1100), b('golge', 'kac', 900)],
  bladeTrap: [...creep, b('ev', 'tuzakKapan', 1300), b('golge', 'kac', 900)],
  bladeVest: [...creep, stab, b('sen', 'yelek', 1200), b('golge', 'kac', 900)],
  bladeGuarding: [...creep, stab, fall, soul],
  blocked: [enter, b('golge', 'engelle', 1500)],
  trapped: [b('ev', 'tuzakKapan', 1300)],
  // Vampir seni ısırır, yere düşersin; Doktor gölgesi gelip iyileştirir, yeşil artılar çıkar ve ayağa kalkarsın.
  savedDoctor: [...swarm, bite, fall, flee, enter, b('golge', 'iyilestir', 1200), b('sen', 'yesilArtilar', 1800), b('sen', 'kalk', 1000)],
  savedGuard: [...swarm, b('golge', 'kalkan', 1100), flee],
  savedTrap: [...swarm, b('ev', 'tuzakKapan', 1300), flee],
  savedVest: [...swarm, bite, b('sen', 'yelek', 1200), flee],
  died: [...swarm, bite, fall, flee, soul],
  diedBlast: [b('ev', 'patlama', 1600), fall, soul],
  diedGuarding: [...swarm, bite, fall, soul],
  diedByGuard: [enter, b('golge', 'vur', 900), fall, soul],
  hunterShot: [enter, b('golge', 'atesEt', 800), fall, soul],
};

/** Sahneler arasındaki boşluk (ms). Görüntü ve ses aynı değeri kullanır. */
export const EVENT_GAP = 600;

const CUES: Partial<Record<Action, SoundId>> = {
  yarasalar: 'wings', isir: 'bite', dagil: 'wings', yesilArtilar: 'heal', kalkan: 'shield', yelek: 'shield',
  tuzakKapan: 'trap', patlama: 'boom', atesEt: 'shot', yereDus: 'death', sinsi: 'drum', sapla: 'stab', vur: 'stab',
};

/** Animasyonda hangi anda (ms) hangi sesin çalacağı. */
export function cutsceneCues(events: SceneId[]): { at: number; sound: SoundId }[] {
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
export const cutsceneSeconds = (events: SceneId[]) =>
  events.reduce((sum, e) => sum + CUTSCENES[e].reduce((s, b) => s + b.ms, 0) + EVENT_GAP, 0) / 1000;
