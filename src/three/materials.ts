// Üçgen verisini three.js'in anlayacağı hale getirir ve paylaşılan malzemeleri kurar.
// React'e bağlı değildir, böylece bilgisayarda tarayıcıda da denenebilir.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, LessDepth, MeshBasicMaterial, SRGBColorSpace,
} from 'three';
import { bake, shadows, type Look } from './mesh';
import { palette } from './models';
import type { Rig } from './stage';

// Telefonda hız için renk dönüşümü tablodan yapılır.
const LINEAR = Float32Array.from({ length: 1025 }, (_, i) => new Color().setRGB(i / 1024, 0, 0, SRGBColorSpace).r);
function toLinear(col: Float32Array): Float32Array {
  const out = new Float32Array(col.length);
  for (let i = 0; i < col.length; i++) out[i] = LINEAR[(col[i] * 1024 + 0.5) | 0];
  return out;
}

/** `col` gündüz, `col2` gece rengi; tek görünümlü sahnelerde ikisi aynıdır. */
export function toGeometry({ pos, col, col2 }: { pos: Float32Array; col: Float32Array; col2: Float32Array }): BufferGeometry {
  const g = new BufferGeometry();
  const day = new BufferAttribute(toLinear(col), 3);
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', day);
  g.setAttribute('color2', col2 === col ? day : new BufferAttribute(toLinear(col2), 3));
  g.computeBoundingSphere();
  return g;
}

/** Gece oranı (0 gündüz, 1 gece) ve alacakaranlık rengi; bütün malzemeler paylaşır. */
export const uniforms = { uNight: { value: 0 }, uTint: { value: new Color(1, 1, 1) } };

/** Işık renklerin içine pişirildiği için sahne ışığı gerekmez. */
export const solidMaterial = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false });
solidMaterial.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = 'attribute vec3 color2;\nuniform float uNight;\nuniform vec3 uTint;\n'
    + shader.vertexShader.replace(/}\s*$/, '  vColor.rgb = mix(color.rgb, color2, uNight) * uTint;\n}');
};

/**
 * Gölgeler aynı düzlemde üst üste biner. Derinlik yuvarlanmazsa iki üçgen arasındaki küçücük hesap farkı
 * bazı piksellerin iki kez koyulaşmasına, ekranda titreyen çizgili yırtıklara yol açar.
 */
function snapDepth(shader: { fragmentShader: string }) {
  shader.fragmentShader = shader.fragmentShader.replace(/}\s*$/, '  gl_FragDepth = floor(gl_FragCoord.z * 8192.0) / 8192.0;\n}');
}
// LessDepth: üst üste binen gölgeler iki kez koyulaşmaz.
export const shadowMaterial = new MeshBasicMaterial({ transparent: true, depthFunc: LessDepth, side: DoubleSide, toneMapped: false });
shadowMaterial.onBeforeCompile = snapDepth;
export const SHADOW = { day: new Color('#1d3a1a'), night: new Color('#02040c') };
export const haloMaterial = new MeshBasicMaterial({
  vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
});
export const SKY = { day: new Color(palette(false).sky), night: new Color(palette(true).sky) };
export const DUSK = new Color(1.25, 0.8, 0.58);
export const WHITE = new Color(1, 1, 1);
export interface Baked { solid: BufferGeometry; shade: BufferGeometry | null; }

export function bakeLayer(rigs: Rig[], look: Look, night?: { rigs: Rig[]; look: Look }): Baked {
  const cast = shadows(rigs);
  let shade: BufferGeometry | null = null;
  if (cast.length) {
    shade = new BufferGeometry();
    shade.setAttribute('position', new BufferAttribute(new Float32Array(cast), 3));
    shade.computeBoundingSphere();
  }
  return { solid: toGeometry(bake(rigs, look, night)), shade };
}
