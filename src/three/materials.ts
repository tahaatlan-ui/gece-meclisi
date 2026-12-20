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
export function toGeometry({ pos, col, col2, surf }: { pos: Float32Array; col: Float32Array; col2: Float32Array; surf?: Float32Array }): BufferGeometry {
  const g = new BufferGeometry();
  const day = new BufferAttribute(toLinear(col), 3);
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', day);
  g.setAttribute('color2', col2 === col ? day : new BufferAttribute(toLinear(col2), 3));
  if (surf) g.setAttribute('surf', new BufferAttribute(surf, 1));
  g.computeBoundingSphere();
  return g;
}

/** Gece oranı (0 gündüz, 1 gece) ve alacakaranlık rengi; bütün malzemeler paylaşır. */
export const uniforms = { uTime:{value:0}, uRain:{value:0}, uNight: { value: 0 }, uTint: { value: new Color(1, 1, 1) }, uDetail: { value: 1 } };

/**
 * Yüzey dokuları görüntü dosyası değil, ekran kartında her piksel için hesaplanır: yakınlaşınca bulanıklaşmaz.
 * Dönen sayı yüzey rengiyle çarpılır (1 = değişiklik yok).
 */
const DETAIL = `
varying vec3 vAt;
varying float vSurf;
varying float vRoad;
uniform float uDetail, uTime, uRain;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
/* Ayrıntı yaklaşık iki pikselden küçülürse kamera kıpırdarken karıncalanır; bu yüzden erken silinir. */
float fine(float size, float pixel) { return clamp(size / max(pixel, 1e-5) * 0.4 - 0.8, 0.0, 1.0); }
float seam(float x, float width, float pixel) { return 1.0 - smoothstep(width, width + pixel, min(fract(x), 1.0 - fract(x))); }
float detail(vec3 base) {
  if (vSurf < 0.5 || uDetail < 0.5) return 1.0;
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
  bool flatTop = abs(n.y) > 0.8;
  vec2 across = flatTop ? vec2(1.0, 0.0) : normalize(vec2(-n.z, n.x) + 1e-5);
  float u = dot(vAt.xz, across), v = flatTop ? vAt.z : vAt.y;
  float pixel = max(length(dFdx(vAt)), length(dFdy(vAt)));
  if (vSurf < 1.5) {
    /* Ahşap: tahtalar, damar, budak, derz. */
    float board = floor(u / 0.19);
    float grain = noise(vec2(u * 46.0, v * 3.2 + board * 7.0)) * 0.65 + noise(vec2(u * 17.0, v * 1.3 + board)) * 0.35;
    float knot = smoothstep(0.82, 0.95, noise(vec2(u * 9.0, v * 6.0 + board * 3.0)));
    float k = (0.66 + 0.68 * grain) * (0.82 + 0.34 * hash(vec2(board, 3.0))) * (1.0 - 0.35 * knot);
    k = mix(1.0, k, fine(0.05, pixel));
    return k * (1.0 - 0.6 * seam(u / 0.19, 0.035, pixel / 0.19) * fine(0.02, pixel));
  }
  if (vSurf < 2.5) {
    /* Kiremit: yuvarlak uçlu sıralar, her biri ayrı tonda. */
    float course = vAt.y / 0.17;
    float along = u / 0.21 + 0.5 * mod(floor(course), 2.0);
    float fx = fract(along) - 0.5;
    float fy = fract(course) - 1.1 * fx * fx;
    float tile = floor(course) + (fy < 0.0 ? -1.0 : 0.0);
    fy = fract(fy);
    float k = (0.55 + 0.75 * smoothstep(0.0, 0.55, fy)) * (0.72 + 0.56 * hash(vec2(floor(along), tile)));
    k *= 1.0 - 0.45 * seam(along, 0.04, pixel / 0.21);
    k *= 0.9 + 0.2 * noise(vec2(u, vAt.y) * 30.0);
    return mix(1.0, k, fine(0.06, pixel));
  }
  if (vSurf < 3.5) {
    /* Taş: şaşırtmalı bloklar, derz ve gözenek. */
    float row = floor(v / 0.16);
    float along = u / 0.3 + hash(vec2(row, 1.0));
    float k = 0.74 + 0.52 * hash(vec2(floor(along), row));
    k *= 0.8 + 0.4 * noise(vec2(u, v) * 22.0);
    float joint = max(seam(along, 0.035, pixel / 0.3), seam(v / 0.16, 0.06, pixel / 0.16));
    return mix(1.0, k * (1.0 - 0.45 * joint), fine(0.05, pixel));
  }
  if (vSurf < 4.5) {
    /* Zemin: geniş lekeler, üstünde çim tutamları ya da toprakta çakıl. */
    vec2 p = vAt.xz;
    float wide = 0.82 + 0.36 * (noise(p * 0.55) * 0.6 + noise(p * 1.7) * 0.4);
    if (vRoad > 0.02) {
      /* Taş yol: şaşırtmalı kaldırım taşları, aralarında koyu derz. */
      vec2 q = p * 3.7;
      q.x += 0.5 * mod(floor(q.y), 2.0) + 0.18 * (hash(vec2(floor(q.y), 4.0)) - 0.5);
      vec2 cell = floor(q);
      vec2 f = fract(q) - 0.5 - 0.09 * vec2(hash(cell + 3.0) - 0.5, hash(cell + 11.0) - 0.5);
      vec2 a3 = abs(f) * vec2(1.0, 1.18);
      float rim = pow(pow(a3.x, 3.0) + pow(a3.y, 3.0), 0.3333);
      float body = 1.0 - smoothstep(0.36, 0.47, rim);
      float tone = 0.7 + 0.5 * hash(cell + 7.0);
      float shine = 1.0 + 0.28 * clamp(-f.y * 1.5 - f.x * 0.5, -0.5, 0.5) * body;
      float cobble = mix(0.42, tone * shine * (0.92 + 0.16 * noise(p * 20.0)), body);
      float wet=uRain*smoothstep(.53,.76,noise(p*1.3));
      cobble=mix(cobble,.68+.9*pow(.5+.5*sin((p.x+p.y)*4.+noise(p*8.+uTime*.35)*2.),5.),wet);
      float kind = mix(1.0, cobble, fine(0.17, pixel));
      return mix(wide, kind * (0.92 + 0.12 * noise(p * 0.8)), vRoad);
    }
    if (base.g > base.r * 1.12) {
      vec2 q = vec2(sin(uTime*1.8+p.y*2.+p.x)*.45+p.x * 13.0 + noise(p * 6.0) * 1.6, p.y * 7.0);
      float blade = noise(q) * 0.7 + noise(p * 24.0) * 0.3;
      float bloom = step(0.985, hash(floor(p * 11.0))) * step(noise(p * 0.8), 0.45);
      return wide * mix(1.0, 0.55 + 0.9 * blade + 1.1 * bloom, fine(0.05, pixel));
    }
    vec2 cell = floor(p * 9.0), inside = fract(p * 9.0) - 0.5 - 0.4 * (vec2(hash(cell + 3.0), hash(cell + 9.0)) - 0.5);
    float stone = step(0.78, hash(cell)) * (1.0 - smoothstep(0.16, 0.24, length(inside)));
    float lit = inside.y < 0.0 ? 0.45 : -0.2;
    float grit = 0.82 + 0.36 * noise(p * 21.0);
    return wide * mix(1.0, grit * (1.0 + stone * lit), fine(0.05, pixel));
  }
  /* Yaprak: üst üste küçük yapraklar; her birinin üstü aydınlık, altı gölgeli. */
  vec2 p = vec2(u, v) * 8.5;
  vec2 i = floor(p), f = fract(p);
  float best = 9.0, lift = 0.0, tone = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 d = g + vec2(hash(i + g), hash(i + g + 17.0)) - f;
    float dist = dot(d, d);
    if (dist < best) { best = dist; lift = -d.y; tone = hash(i + g + 5.0); }
  }
  float k = (0.62 + 0.7 * tone) * (1.0 + 0.55 * clamp(lift, -0.6, 0.6)) * (1.15 - 0.5 * sqrt(best));
  return mix(1.0, k, fine(0.07, pixel));
}
`;

export const setTextures = (on: boolean) => { uniforms.uDetail.value = on ? 1 : 0; };

/** Işık renklerin içine pişirildiği için sahne ışığı gerekmez. */
export const solidMaterial = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false });
solidMaterial.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = 'uniform float uTime;\nattribute vec3 color2;\nattribute float surf;\nuniform float uNight;\nuniform vec3 uTint;\nvarying vec3 vAt;\nvarying float vSurf;\nvarying float vRoad;\n'
    + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n if(abs(surf-5.)<.1) transformed.x+=.035*sin(uTime*1.6+position.z+position.y)*smoothstep(.3,2.,position.y);').replace(/}\s*$/, '  vColor.rgb = mix(color.rgb, color2, uNight) * uTint;\n  vAt = position;\n  vSurf = surf;\n  float hi = max(color.r, max(color.g, color.b)), lo = min(color.r, min(color.g, color.b));\n  vRoad = 1.0 - smoothstep(0.55, 0.8, (hi - lo) / max(hi, 1e-4));\n}');
  shader.fragmentShader = DETAIL + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= detail(diffuseColor.rgb);');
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
