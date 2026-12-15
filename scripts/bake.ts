// Köyün bütün değişmeyen parçalarını önceden hesaplayıp assets/village.bin dosyasına yazar: npx tsx scripts/bake.ts
// Telefon dosyayı hiç işlemeden ekran kartına verir.
import { writeFileSync } from 'fs';
import { join } from 'path';
import { DEFAULT_LOOKS } from '../src/game/characters';
import { bake, shadows } from '../src/three/mesh';
import { layerInputs, menuFrame, villageFrame, type Frame } from '../src/three/stage';

// Menü, her evi dolu (yaşayan ve ölü) köy ve boş arsalar: hangi oyun kurulursa kurulsun hepsi hazır olur.
const village = (count: number, alive: boolean, ruined = false) => villageFrame({
  players: DEFAULT_LOOKS.slice(0, count).map((character, i) => ({ id: `p${i}`, character, alive, ruined })), you: '', night: false, selected: null,
}, 0);
const frames: Frame[] = [menuFrame(0), village(12, true), village(12, false), village(12, false, true), village(12, true, true), village(0, true)];
const seen = new Map(frames.flatMap(layerInputs).map((l) => [l.key, l]));

// sRGB'den doğrusal renge (ekran kartının beklediği).
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const colors = (list: Float32Array) => Uint16Array.from(list, (v) => Math.round(linear(v) * 65535));
/** Parçayı saran küre; telefonda 450 bin köşe taranmasın. */
const sphere = (p: ArrayLike<number>) => {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i++) { low[i % 3] = Math.min(low[i % 3], p[i]); high[i % 3] = Math.max(high[i % 3], p[i]); }
  const center = low.map((v, k) => (v + high[k]) / 2);
  return [...center, Math.hypot(...high.map((v, k) => v - center[k]))];
};

const chunks: Uint8Array[] = [];
let offset = 0;
/** Her dizi 4 baytlık sınırda başlar. */
const push = (a: ArrayBufferView) => {
  chunks.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
  offset += a.byteLength;
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { chunks.push(new Uint8Array(pad)); offset += pad; }
};

const layers = [...seen.values()].map((l) => {
  const solid = bake(l.rigs, l.look, l.night);
  const shade = new Float32Array(shadows(l.rigs));
  push(solid.pos); push(colors(solid.col)); push(colors(solid.col2)); push(solid.surf); push(shade);
  return { key: l.key, verts: solid.pos.length / 3, shade: shade.length / 3, ball: sphere(solid.pos), shadeBall: shade.length ? sphere(shade) : null };
});

let header = JSON.stringify({ layers });
header += ' '.repeat((4 - (header.length % 4)) % 4);
const size = Buffer.alloc(4);
size.writeUInt32LE(header.length);
const file = Buffer.concat([size, Buffer.from(header, 'ascii'), ...chunks]);
writeFileSync(join(__dirname, '..', 'assets', 'village.bin'), file);
console.log(`village.bin: ${layers.length} parça, ${(file.length / 1e6).toFixed(1)} MB`);
