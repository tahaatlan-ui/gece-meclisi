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
