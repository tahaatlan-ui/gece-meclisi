// Köyün değişmeyen parçaları APK derlenirken hesaplanır (scripts/bake.ts); telefon yalnızca okur.
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import type { Baked } from './materials';

interface Header { layers: { key: string; verts: number; shade: number; ball: number[]; shadeBall: number[] | null }[] }

const bounds = (g: BufferGeometry, [x, y, z, r]: number[]) => { g.boundingSphere = new Sphere(new Vector3(x, y, z), r); return g; };

export async function loadPrebaked(): Promise<Map<string, Baked>> {
  const asset = Asset.fromModule(require('../../assets/village.bin'));
  await asset.downloadAsync();
  const data: Uint8Array = await new File(asset.localUri!).bytes();
  const buffer = data.buffer as ArrayBuffer, start = data.byteOffset;
  const length = new DataView(buffer, start, 4).getUint32(0, true);
  let json = '';
  for (let i = 4; i < 4 + length; i++) json += String.fromCharCode(data[i]);
  const header: Header = JSON.parse(json);
  let at = start + 4 + length;

  // Sayılar dosyada ekran kartının istediği biçimdedir; tek tek çevrilmez, yalnızca kopyalanır.
  const take = (bytes: number) => {
    const part = buffer.slice(at, at + bytes);
    at += bytes + ((4 - (bytes % 4)) % 4);
    return part;
  };
  const points = (count: number) => new BufferAttribute(new Float32Array(take(count * 12)), 3);
  const colors = (count: number) => new BufferAttribute(new Uint16Array(take(count * 6)), 3, true);

  const result = new Map<string, Baked>();
  for (const layer of header.layers) {
    const solid = new BufferGeometry();
    solid.setAttribute('position', points(layer.verts));
    solid.setAttribute('color', colors(layer.verts));
    solid.setAttribute('color2', colors(layer.verts));
    solid.setAttribute('surf', new BufferAttribute(new Float32Array(take(layer.verts * 4)), 1));
    const cast = points(layer.shade);
    let shade: BufferGeometry | null = null;
    if (layer.shadeBall) {
      shade = new BufferGeometry();
      shade.setAttribute('position', cast);
      bounds(shade, layer.shadeBall);
    }
    result.set(layer.key, { solid: bounds(solid, layer.ball), shade });
  }
  return result;
}
