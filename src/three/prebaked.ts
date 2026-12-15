// Köyün değişmeyen parçaları APK derlenirken hesaplanır (scripts/bake.ts); telefon yalnızca okur.
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { BufferAttribute, BufferGeometry, Color, SRGBColorSpace } from 'three';
import type { Baked } from './materials';

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => new Color().setRGB(i / 255, 0, 0, SRGBColorSpace).r);

interface Header { scale: number; layers: { key: string; verts: number; shade: number }[] }

export async function loadPrebaked(): Promise<Map<string, Baked>> {
  const asset = Asset.fromModule(require('../../assets/village.bin'));
  await asset.downloadAsync();
  const data: Uint8Array = await new File(asset.localUri!).bytes();
  const length = data[0] | (data[1] << 8) | (data[2] << 16) | (data[3] << 24);
  let json = '';
  for (let i = 4; i < 4 + length; i++) json += String.fromCharCode(data[i]);
  const header: Header = JSON.parse(json);
  let at = 4 + length;

  const points = (count: number) => {
    const out = new Float32Array(count * 3);
    for (let i = 0; i < out.length; i++, at += 2) out[i] = (((data[at] | (data[at + 1] << 8)) << 16) >> 16) / header.scale;
    return new BufferAttribute(out, 3);
  };
  const colors = (count: number) => {
    const out = new Float32Array(count * 3);
    for (let i = 0; i < out.length; i++) out[i] = LINEAR[data[at++]];
    return new BufferAttribute(out, 3);
  };
  const geometry = (attributes: [string, BufferAttribute][]) => {
    const g = new BufferGeometry();
    attributes.forEach(([name, a]) => g.setAttribute(name, a));
    g.computeBoundingSphere();
    return g;
  };

  const result = new Map<string, Baked>();
  for (const layer of header.layers) {
    const position = points(layer.verts);
    const solid = geometry([['position', position], ['color', colors(layer.verts)], ['color2', colors(layer.verts)]]);
    const shade = layer.shade ? geometry([['position', points(layer.shade)]]) : null;
    result.set(layer.key, { solid, shade });
    // Ekran donmasın diye katmanlar arasında nefes alınır.
    await new Promise((done) => setTimeout(done, 0));
  }
  return result;
}
