import { Vibration } from 'react-native';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import type { SoundId } from './types';

const FILES: Record<SoundId, number> = {
  tap: require('../../assets/sounds/tap.wav'),
  select: require('../../assets/sounds/select.wav'),
  drum: require('../../assets/sounds/drum.wav'),
  toll: require('../../assets/sounds/toll.wav'),
  night: require('../../assets/sounds/night.wav'),
  morning: require('../../assets/sounds/morning.wav'),
  vote: require('../../assets/sounds/vote.wav'),
  death: require('../../assets/sounds/death.wav'),
  stab: require('../../assets/sounds/stab.wav'),
  heal: require('../../assets/sounds/heal.wav'),
  shield: require('../../assets/sounds/shield.wav'),
  trap: require('../../assets/sounds/trap.wav'),
  boom: require('../../assets/sounds/boom.wav'),
  shot: require('../../assets/sounds/shot.wav'),
  win: require('../../assets/sounds/win.wav'),
  lose: require('../../assets/sounds/lose.wav'),
  wings: require('../../assets/sounds/wings.wav'),
  bite: require('../../assets/sounds/bite.wav'),
};

export type AmbienceId = 'music' | 'night' | 'day';
/** Her durumda çalan döngüler ve ses düzeyleri; müzik ile ortam sesi farklı boydadır. */
const LOOPS: Record<AmbienceId, [file: number, volume: number][]> = {
  music: [[require('../../assets/sounds/music.m4a'), 0.5]],
  night: [[require('../../assets/sounds/music_night.m4a'), 0.45], [require('../../assets/sounds/ambient_night.m4a'), 0.35]],
  day: [[require('../../assets/sounds/music_day.m4a'), 0.4], [require('../../assets/sounds/ambient_day.m4a'), 0.25]],
};

let ambienceOn = true;
let wanted: AmbienceId | null = null;
let paused = false;
let current: AmbienceId | null = null;
const loops = new Map<AmbienceId, AudioPlayer[]>();

function syncLoop(): void {
  const next = ambienceOn && !paused ? wanted : null;
  if (current === next) return;
  try {
    if (current) loops.get(current)?.forEach((p) => p.pause());
    current = null;
    if (!next) return;
    let players = loops.get(next);
    if (!players) {
      players = LOOPS[next].map(([file, volume]) => {
        const player = createAudioPlayer(file);
        player.loop = true;
        player.volume = volume;
        return player;
      });
      loops.set(next, players);
    }
    players.forEach((p) => p.play());
    current = next;
  } catch {
    // ses olmadan da oynanır
  }
}

/** Arkada dönen müzik ya da ortam sesi. */
export function ambience(id: AmbienceId | null): void {
  wanted = id;
  syncLoop();
}

export function setAmbienceEnabled(on: boolean): void {
  ambienceOn = on;
  syncLoop();
}

/** Uygulama arka plandayken susar. */
export function setAmbiencePaused(value: boolean): void {
  paused = value;
  syncLoop();
}

let enabled = true;
let vibrate = false;
/** Titreşim açıkken önemli olaylar sesle birlikte (ya da sesin yerine) titretir. */
const BUZZ: Partial<Record<SoundId, number[]>> = {
  night: [0, 220], morning: [0, 110, 80, 110], vote: [0, 90], death: [0, 450], stab: [0, 160], bite: [0, 160], boom: [0, 320],
  trap: [0, 140], shot: [0, 200], toll: [0, 320, 120, 320], heal: [0, 60, 50, 60], shield: [0, 100], win: [0, 90, 70, 90, 70, 240], lose: [0, 520],
  drum: [0, 70, 60, 70],
};
const players = new Map<SoundId, AudioPlayer>();

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

export function setVibrationEnabled(on: boolean): void {
  vibrate = on;
}

/** Ses çalınamazsa oyun sessizce devam eder. */
export function play(id: SoundId): void {
  const buzz = BUZZ[id];
  if (vibrate && buzz) { try { Vibration.vibrate(buzz); } catch { /* titreşim yoksa geç */ } }
  if (!enabled) return;
  try {
    const known = players.get(id);
    if (known) {
      known.seekTo(0).then(() => known.play()).catch(() => {});
    } else {
      const player = createAudioPlayer(FILES[id]);
      players.set(id, player);
      player.play();
    }
  } catch {
    // ses olmadan da oynanır
  }
}
