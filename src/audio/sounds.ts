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
const LOOPS: Record<AmbienceId, number> = {
  music: require('../../assets/sounds/music.wav'),
  night: require('../../assets/sounds/ambient_night.wav'),
  day: require('../../assets/sounds/ambient_day.wav'),
};

let ambienceOn = true;
let wanted: AmbienceId | null = null;
let paused = false;
let loop: { id: AmbienceId; player: AudioPlayer } | null = null;
const loops = new Map<AmbienceId, AudioPlayer>();

function syncLoop(): void {
  const next = ambienceOn && !paused ? wanted : null;
  if (loop && loop.id === next) return;
  try {
    loop?.player.pause();
    loop = null;
    if (!next) return;
    let player = loops.get(next);
    if (!player) {
      player = createAudioPlayer(LOOPS[next]);
      player.loop = true;
      player.volume = 0.5;
      loops.set(next, player);
    }
    player.play();
    loop = { id: next, player };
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
const players = new Map<SoundId, AudioPlayer>();

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

/** Ses çalınamazsa oyun sessizce devam eder. */
export function play(id: SoundId): void {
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
