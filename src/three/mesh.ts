// Parçaları üçgenlere çevirir ve ışığı renklere "pişirir". Sahne ve önizleme aynı kodu kullanır,
// böylece yüzlerce parça telefonda tek çizim çağrısıyla gösterilir.
import { SURF, type Part, type Vec3 } from './models';
import type { Rig } from './stage';

export interface Soup {
  /** Her üçgen 9 sayı. */
  pos: ArrayLike<number> & Iterable<number>;
  /** Köşe başına sRGB (0-1). */
  col: ArrayLike<number> & Iterable<number>;
}

const rx = ([x, y, z]: Vec3, a: number): Vec3 => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const ry = ([x, y, z]: Vec3, a: number): Vec3 => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
const rz = ([x, y, z]: Vec3, a: number): Vec3 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const unit = (a: Vec3): Vec3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Yüz: köşeler ve (yumuşak gölgeleme için) köşe normalleri. Normal yoksa yüz düz boyanır. */
interface Face { pts: Vec3[]; normals?: Vec3[]; }

/** Kenarları pahlı kutu; köşe normalleri komşu yüzler arasında yumuşak geçiş yapar. */
function roundBox(a: number, b: number, c: number): Face[] {
  const half = [a / 2, b / 2, c / 2];
  const r = Math.min(0.11, Math.min(a, b, c) * 0.38);
  // Köşenin (sx, sy, sz) "axis" yüzüne ait noktası.
  const v = (s: number[], axis: number): Vec3 => s.map((k, i) => k * (half[i] - (i === axis ? 0 : r))) as Vec3;
  const n = (s: number[], axis: number): Vec3 => [0, 1, 2].map((i) => (i === axis ? s[i] : 0)) as Vec3;
  const face = (corners: [number[], number][]): Face => ({ pts: corners.map(([s, k]) => v(s, k)), normals: corners.map(([s, k]) => n(s, k)) });
  const out: Face[] = [];
  const point = (axis: number, x: number, j: number, y: number, k: number, z: number) => {
    const s = [0, 0, 0]; s[axis] = x; s[j] = y; s[k] = z; return s;
  };
  for (let axis = 0; axis < 3; axis++) {
    const j = (axis + 1) % 3, k = (axis + 2) % 3;
    for (const x of [-1, 1]) {
      out.push(face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => [point(axis, x, j, y, k, z), axis])));
    }
    // "axis" boyunca uzanan dört kenar şeridi.
    for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const lo = point(axis, -1, j, y, k, z), hi = point(axis, 1, j, y, k, z);
      out.push(face([[lo, j], [hi, j], [hi, k], [lo, k]]));
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    out.push(face([[[x, y, z], 0], [[x, y, z], 1], [[x, y, z], 2]]));
  }
  return out;
}

function faces(p: Part): Face[] {
  if (p.shape === 'quad') return [{ pts: p.points! }];
  const [a, b, c, d] = p.size;
  const flatFaces = (list: Vec3[][]): Face[] => list.map((pts) => ({ pts }));
  if (p.shape === 'gable') {
    const x = a / 2, y = b / 2, z = c / 2;
    const q: Vec3[] = [[-x, -y, z], [x, -y, z], [0, y, z], [-x, -y, -z], [x, -y, -z], [0, y, -z]];
    return flatFaces([[0, 1, 2], [4, 3, 5], [1, 4, 5, 2], [3, 0, 2, 5], [3, 4, 1, 0]].map((f) => f.map((i) => q[i])));
  }
  if (p.shape === 'box') {
    // İnce ve minik parçalarda yuvarlaklık görünmez, üçgen harcamaya değmez.
    if (Math.min(a, b, c) >= 0.07 && Math.max(a, b, c) >= 0.14) return roundBox(a, b, c);
    const v = (i: number): Vec3 => [(i & 1 ? a : -a) / 2, (i & 2 ? b : -b) / 2, (i & 4 ? c : -c) / 2];
    return flatFaces([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]].map((f) => f.map(v)));
  }
  if (p.shape === 'ball') {
    const n = b + 2, m = Math.max(5, Math.round(n * 0.7));
    const v = (i: number, j: number): Vec3 => {
      const u = (i / n) * Math.PI * 2, w = (j / m) * Math.PI;
      return [a * Math.sin(w) * Math.sin(u), a * Math.cos(w), a * Math.sin(w) * Math.cos(u)];
    };
    return Array.from({ length: n * m }, (_, k) => {
      const i = k % n, j = Math.floor(k / n);
      const pts = [v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i + 1, j)];
      return { pts, normals: pts.map(unit) };
    });
  }
  const [top, bottom, h, n] = p.shape === 'taper' ? [a, b, c, d] : [p.shape === 'cone' ? 0 : a, a, b, c];
  const dir = (i: number): Vec3 => [Math.sin((i / n) * Math.PI * 2), 0, Math.cos((i / n) * Math.PI * 2)];
  const ring = (r: number, y: number): Vec3[] => Array.from({ length: n }, (_, i) => [r * dir(i)[0], y, r * dir(i)[2]]);
  const low = ring(bottom, -h / 2), high = ring(top, h / 2);
  const normal = (i: number): Vec3 => unit([dir(i)[0] * h, bottom - top, dir(i)[2] * h]);
  const sides: Face[] = low.map((q, i) => ({
    pts: [q, low[(i + 1) % n], high[(i + 1) % n], high[i]],
    // Az kenarlılar (diken, fener külahı) köşeli kalır.
    normals: n >= 6 ? [normal(i), normal(i + 1), normal(i + 1), normal(i)] : undefined,
  }));
  // Dik duran parçanın alt kapağı yukarıdan hiç görünmez.
  if (top === 0) return sides;
  return p.rot ? [...sides, { pts: high }, { pts: [...low].reverse() }] : [...sides, { pts: high }];
}

const turn = (v: Vec3, rot?: Vec3): Vec3 => (rot ? rx(ry(rz(v, rot[2]), rot[1]), rot[0]) : v);

const SUN = unit([0.2, 0.82, 0.55]);
const VIEW = unit([1, 0.9, 1]);
const parsed = new Map<string, Vec3>();
const hex = (color: string): Vec3 => {
  let c = parsed.get(color);
  if (!c) parsed.set(color, (c = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255) as Vec3));
  return c;
};

/** Pencere, fener, ateş: çevresini renklere işlenen nokta ışık. */
export interface Light { pos: Vec3; radius: number; color: Vec3; }
/** Havada asılı yumuşak parıltı (ya da sis). */
export interface Glow { pos: Vec3; radius: number; color: string; strength: number; }

export interface Look {
  dark: boolean;
  lights?: Light[];
  /** 0 = net, 1 = tamamen sis. */
  fog?: { color: string; amount: (x: number, z: number) => number };
}

/**
 * Bir parçanın hazır hali. Telefonda hız için her parça yalnızca bir kez üçgenlere ayrılır;
 * sonra her yerleştirmede sadece döndürülür, taşınır ve boyanır.
 */
interface Compiled {
  /** Köşeler (parçanın dönüşü ve yeri uygulanmış) ve normalleri. */
  v: Float64Array;
  n: Float64Array;
  /** Köşenin renk sırası. */
  c: string[];
  /** Üçgen köşe sıraları. */
  tri: Uint16Array;
  /** Yüzey dokusu. */
  surf: number;
  /** Parçayı saran küre. */
  mid: Vec3;
  radius: number;
}

const cache = new WeakMap<Part, Compiled>();

/** Ahşap ve taş renkleri dokusunu kendiliğinden alır (evler, köprü, darağacı...). */
const BY_COLOR: Record<string, number> = {};
for (const c of ['#9a6236', '#6d4226', '#94552f', '#59321f', '#502c1c', '#8a4c2b', '#b58a5a', '#9d744a', '#86633f', '#a9672f', '#b9773c', '#b37a45', '#b98245', '#a56a36', '#5a3320', '#8a5630', '#8a5a38', '#a06c38', '#a05d34', '#8a4f2c', '#9b5d38', '#885030', '#a26238']) BY_COLOR[c] = SURF.wood;
for (const c of ['#8b7a70', '#877569', '#a99a8c', '#9a8a80', '#83756f', '#ab9b8c', '#b4b1ab', '#d0cdc5', '#99968f', '#9d9b97', '#b6b3ad', '#85837f']) BY_COLOR[c] = SURF.stone;

function compile(part: Part): Compiled {
  const known = cache.get(part);
  if (known) return known;
  const local = (q: Vec3) => add(turn(q, part.rot), part.pos);
  const centre = local([0, 0, 0]);
  const v: number[] = [], n: number[] = [], c: string[] = [], tri: number[] = [];
  for (const face of faces(part)) {
    const pts = face.pts.map(local);
    let normals: Vec3[];
    if (face.normals) {
      normals = face.normals.map((q) => turn(q, part.rot));
    } else {
      // Newell yöntemiyle yüz normali.
      let sum: Vec3 = [0, 0, 0];
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length];
        sum = add(sum, [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]);
      });
      let normal = unit(sum);
      const mid = pts.reduce(add, [0, 0, 0] as Vec3).map((x) => x / pts.length) as Vec3;
      // Kapalı şekillerde normal dışarıya, düz yüzeylerde kameraya döner.
      const out = part.shape === 'quad' ? VIEW : [mid[0] - centre[0], mid[1] - centre[1], mid[2] - centre[2]];
      if (normal[0] * out[0] + normal[1] * out[1] + normal[2] * out[2] < 0) normal = [-normal[0], -normal[1], -normal[2]];
      normals = pts.map(() => normal);
    }
    const first = c.length;
    pts.forEach((q, i) => {
      v.push(q[0], q[1], q[2]);
      n.push(normals[i][0], normals[i][1], normals[i][2]);
      c.push(part.colors?.[i] ?? part.color);
    });
    for (let i = 2; i < pts.length; i++) tri.push(first, first + i - 1, first + i);
  }
  const mid: Vec3 = [0, 0, 0];
  for (let i = 0; i < v.length; i++) mid[i % 3] += (v[i] * 3) / v.length;
  let radius = 0;
  for (let i = 0; i < v.length; i += 3) radius = Math.max(radius, Math.hypot(v[i] - mid[0], v[i + 1] - mid[1], v[i + 2] - mid[2]));
  const out = { v: Float64Array.from(v), n: Float64Array.from(n), c, tri: Uint16Array.from(tri), mid, radius, surf: part.surf ?? BY_COLOR[part.color] ?? SURF.none };
  cache.set(part, out);
  return out;
}

/** Bir köşeyi rig'in ölçek, yatma, dönüş ve yerine göre dünyaya taşır. */
function placer(rig: Rig) {
  const ct = Math.cos(rig.tilt), st = Math.sin(rig.tilt), cy = Math.cos(rig.rotY), sy = Math.sin(rig.rotY);
  const [px, py, pz] = rig.pos, k = rig.scale;
  return (src: ArrayLike<number>, i: number, out: Float64Array, o: number, direction: boolean) => {
    const s = direction ? 1 : k;
    const x = src[i] * s, y0 = src[i + 1] * s, z0 = src[i + 2] * s;
    const y = y0 * ct - z0 * st, z = y0 * st + z0 * ct;
    out[o] = x * cy + z * sy + (direction ? 0 : px);
    out[o + 1] = y + (direction ? 0 : py);
    out[o + 2] = -x * sy + z * cy + (direction ? 0 : pz);
  };
}

interface Tone { ambient: Vec3; key: Vec3; strength: number; fog: Vec3 | null; amount?: (x: number, z: number) => number; }
const tone = (look: Look): Tone => ({
  ambient: look.dark ? [0.34, 0.29, 0.43] : [0.62, 0.56, 0.6],
  key: look.dark ? [0.22, 0.2, 0.3] : [0.62, 0.5, 0.34],
  strength: look.dark ? 1 : 0.3,
  fog: look.fog ? hex(look.fog.color) : null,
  amount: look.fog?.amount,
});

function dye(out: Float64Array, i: number, t: Tone, color: string, glow: boolean | undefined, sun: number, ao: number,
  lr: number, lg: number, lb: number, x: number, z: number) {
  const base = hex(color);
  let r = base[0], g = base[1], b = base[2];
  if (!glow) {
    const ar = lr * t.strength, ag = lg * t.strength, ab = lb * t.strength;
    r = r * ((t.ambient[0] + t.key[0] * sun) * ao + ar) + ar * 0.04;
    g = g * ((t.ambient[1] + t.key[1] * sun) * ao + ag) + ag * 0.04;
    b = b * ((t.ambient[2] + t.key[2] * sun) * ao + ab) + ab * 0.04;
  }
  const f = t.fog ? t.amount!(x, z) : 0;
  if (f) { r += (t.fog![0] - r) * f; g += (t.fog![1] - g) * f; b += (t.fog![2] - b) * f; }
  out[i] = r > 1 ? 1 : r; out[i + 1] = g > 1 ? 1 : g; out[i + 2] = b > 1 ? 1 : b;
}

/**
 * Gökyüzü ışığı + güneş/ay + nokta ışıklar + yere yakın koyulaşma + sis.
 * `night` verilirse aynı üçgenlerin gece renkleri de (col2) tek geçişte hesaplanır;
 * ışık hesabı bir kez yapılır. İki rig listesi aynı şekildedir, yalnızca renkleri farklı olabilir.
 */
export function bake(rigs: Rig[], look: Look, night?: { rigs: Rig[]; look: Look }): { pos: Float32Array; col: Float32Array; col2: Float32Array; surf: Float32Array } {
  let total = 0;
  for (const rig of rigs) for (const part of rig.parts) total += compile(part).tri.length * 3;
  const pos = new Float32Array(total), col = new Float32Array(total);
  const col2 = night ? new Float32Array(total) : col;
  const surf = new Float32Array(total / 3);
  const first = tone(look), second = night ? tone(night.look) : first;
  const lights = (night?.look ?? look).lights ?? [];
  const near: Light[] = [];
  let world = new Float64Array(3000), normal = new Float64Array(3000), paint = new Float64Array(3000), paint2 = new Float64Array(3000);
  const mid = new Float64Array(3);
  let o = 0;

  for (let ri = 0; ri < rigs.length; ri++) {
    const rig = rigs[ri];
    const place = placer(rig);
    for (let pi = 0; pi < rig.parts.length; pi++) {
      const part = rig.parts[pi];
      const m = compile(part);
      const other = night ? night.rigs[ri].parts[pi] : part;
      const m2 = other === part ? m : compile(other);
      const size = m.v.length;
      if (size > world.length) {
        world = new Float64Array(size); normal = new Float64Array(size); paint = new Float64Array(size); paint2 = new Float64Array(size);
      }
      // Yalnızca parçaya yetişen ışıklar hesaba katılır.
      place(m.mid, 0, mid, 0, false);
      near.length = 0;
      if (!part.glow || !other.glow) {
        for (const l of lights) {
          const dx = l.pos[0] - mid[0], dy = l.pos[1] - mid[1], dz = l.pos[2] - mid[2], reach = l.radius + m.radius * rig.scale;
          if (dx * dx + dy * dy + dz * dz < reach * reach) near.push(l);
        }
      }
      for (let i = 0; i < size; i += 3) {
        place(m.v, i, world, i, false);
        place(m.n, i, normal, i, true);
        const x = world[i], y = world[i + 1], z = world[i + 2];
        const nx = normal[i], ny = normal[i + 1], nz = normal[i + 2];
        const sun = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]);
        const ao = 0.76 + 0.24 * Math.min(1, Math.max(0, y) / 1.1);
        let ar = 0, ag = 0, ab = 0;
        for (let j = 0; j < near.length; j++) {
          const l = near[j];
          const dx = l.pos[0] - x, dy = l.pos[1] - y, dz = l.pos[2] - z;
          const square = dx * dx + dy * dy + dz * dz;
          if (square >= l.radius * l.radius) continue;
          const dist = Math.sqrt(square);
          const facing = 0.45 + 0.55 * Math.max(0, (nx * dx + ny * dy + nz * dz) / (dist || 1));
          const q = 1 - dist / l.radius, f = q * q * facing;
          ar += l.color[0] * f; ag += l.color[1] * f; ab += l.color[2] * f;
        }
        dye(paint, i, first, m.c[i / 3], part.glow, sun, ao, ar, ag, ab, x, z);
        if (night) dye(paint2, i, second, m2.c[i / 3], other.glow, sun, ao, ar, ag, ab, x, z);
      }
      const tri = m.tri;
      for (let i = 0; i < tri.length; i++) {
        const k = tri[i] * 3;
        surf[o / 3] = m.surf;
        pos[o] = world[k]; pos[o + 1] = world[k + 1]; pos[o + 2] = world[k + 2];
        col[o] = paint[k]; col[o + 1] = paint[k + 1]; col[o + 2] = paint[k + 2];
        if (night) { col2[o] = paint2[k]; col2[o + 1] = paint2[k + 1]; col2[o + 2] = paint2[k + 2]; }
        o += 3;
      }
    }
  }
  return { pos, col, col2, surf };
}

/** Kameraya bakan yumuşak daireler; toplamalı karışımla çizilir (kenar siyah = görünmez). */
export function halos(glows: Glow[], yaw: number, pitch: number): Soup {
  const right: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up: Vec3 = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
  const toEye: Vec3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const soup = { pos: [] as number[], col: [] as number[] };
  const N = 14;
  for (const g of glows) {
    const c = hex(g.color);
    // Daire zemine saplanıp düz bir kenarla kesilmesin diye kameraya doğru çekilir
    // (dikey izdüşümde ekrandaki yeri değişmez).
    const lift = Math.max(0, g.radius * Math.cos(pitch) - g.pos[1]) / Math.sin(Math.max(pitch, 0.35));
    const middle = g.pos.map((v, k) => v + toEye[k] * lift) as Vec3;
    const ring = (i: number, r: number): Vec3 => {
      const a = (i / N) * Math.PI * 2;
      return middle.map((v, k) => v + (right[k] * Math.cos(a) + up[k] * Math.sin(a)) * r * g.radius) as Vec3;
    };
    const tone = (k: number) => c.map((v) => v * g.strength * k) as Vec3;
    const push = (p: Vec3, k: number) => { soup.pos.push(...p); soup.col.push(...tone(k)); };
    for (let i = 0; i < N; i++) {
      push(middle, 1); push(ring(i, 0.5), 0.45); push(ring(i + 1, 0.5), 0.45);
      push(ring(i, 0.5), 0.45); push(ring(i, 1), 0); push(ring(i + 1, 1), 0);
      push(ring(i, 0.5), 0.45); push(ring(i + 1, 1), 0); push(ring(i + 1, 0.5), 0.45);
    }
  }
  return soup;
}

/** Gölge yönü: güneşin tersine, yere yatırılmış. */
const CAST: [number, number] = [0.42, -0.5];
export const SHADOW_Y = 0.045;

function hull(points: [number, number][]): [number, number][] {
  const p = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const q of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half([...p].reverse())];
}

/** Her parçanın yere düşen gölgesi (düz üçgenler). Küçük ve yerdeki parçalar atlanır. */
export function shadows(rigs: Rig[]): number[] {
  const out: number[] = [];
  const q = new Float64Array(3);
  for (const rig of rigs) {
    if (rig.flat) continue;
    const place = placer(rig);
    for (const part of rig.parts) {
      if (Math.max(...part.size.slice(0, 3)) < 0.2) continue;
      const m = compile(part);
      const points: [number, number][] = [];
      let top = -Infinity;
      for (let i = 0; i < m.v.length; i += 3) {
        place(m.v, i, q, 0, false);
        if (q[1] > top) top = q[1];
        points.push([q[0] + CAST[0] * q[1], q[2] + CAST[1] * q[1]]);
      }
      if (top < 0.25) continue;
      const poly = hull(points);
      for (let i = 2; i < poly.length; i++) {
        for (const p of [poly[0], poly[i - 1], poly[i]]) out.push(p[0], SHADOW_Y, p[1]);
      }
    }
  }
  return out;
}
