// Menü köyünün parçalarını önceden hesaplayıp assets/village.bin dosyasına yazar: npx tsx scripts/bake.ts
import { writeFileSync } from 'fs';
import { join } from 'path';
import { bake, shadows } from '../src/three/mesh';
import { layerInputs, menuFrame } from '../src/three/stage';

const layers = layerInputs(menuFrame(0)).map((l) => ({ key: l.key, ...bake(l.rigs, l.look, l.night), shade: shadows(l.rigs) }));

let far = 0;
for (const l of layers) for (const list of [l.pos, l.shade]) for (const v of list) far = Math.max(far, Math.abs(v));
const scale = Math.floor(32767 / far);

const header = Buffer.from(JSON.stringify({ scale, layers: layers.map((l) => ({ key: l.key, verts: l.pos.length / 3, shade: l.shade.length / 3 })) }), 'ascii');
const size = Buffer.alloc(4);
size.writeUInt32LE(header.length);
const points = (list: ArrayLike<number>) => {
  const out = Buffer.alloc(list.length * 2);
  for (let i = 0; i < list.length; i++) out.writeInt16LE(Math.round(list[i] * scale), i * 2);
  return out;
};
const colors = (list: Float32Array) => Buffer.from(Uint8Array.from(list, (v) => Math.round(v * 255)));

const file = Buffer.concat([size, header, ...layers.flatMap((l) => [points(l.pos), colors(l.col), colors(l.col2), points(l.shade)])]);
writeFileSync(join(__dirname, '..', 'assets', 'village.bin'), file);
console.log(`village.bin: ${layers.length} parça, ${(file.length / 1e6).toFixed(1)} MB, ölçek ${scale}`);
