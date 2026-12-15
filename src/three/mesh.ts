// Parçaları üçgenlere çevirir ve ışığı renklere "pişirir". Sahne ve önizleme aynı kodu kullanır,
// böylece yüzlerce parça telefonda tek çizim çağrısıyla gösterilir.
import type { Part, Vec3 } from './models';
import type { Rig } from './stage';

export interface Soup {
  /** Her üçgen 9 sayı. */
  pos: number[];
  /** Köşe başına sRGB (0-1). */
  col: number[];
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

function place(q: Vec3, part: Part, rig: Rig): Vec3 {
  const v = add(turn(q, part.rot), part.pos).map((x) => x * rig.scale) as Vec3;
  return add(ry(rx(v, rig.tilt), rig.rotY), rig.pos);
}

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

/** Gökyüzü ışığı + güneş/ay + nokta ışıklar + yere yakın koyulaşma + sis. */
function paint(color: string, n: Vec3, p: Vec3, look: Look, glow?: boolean): Vec3 {
  const base = hex(color);
  let out = base;
  if (!glow) {
    const sun = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]);
    const ao = 0.76 + 0.24 * Math.min(1, Math.max(0, p[1]) / 1.1);
    const ambient: Vec3 = look.dark ? [0.34, 0.29, 0.43] : [0.62, 0.56, 0.6];
    const key: Vec3 = look.dark ? [0.22, 0.2, 0.3] : [0.62, 0.5, 0.34];
    const add: Vec3 = [0, 0, 0];
    for (const l of look.lights ?? []) {
      const dx = l.pos[0] - p[0], dy = l.pos[1] - p[1], dz = l.pos[2] - p[2];
      const square = dx * dx + dy * dy + dz * dz;
      if (square >= l.radius * l.radius) continue; // çoğu ışık uzaktadır, kök almadan ele
      const dist = Math.sqrt(square);
      const facing = 0.45 + 0.55 * Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / (dist || 1));
      const k = (1 - dist / l.radius) ** 2 * facing * (look.dark ? 1 : 0.3);
      for (let i = 0; i < 3; i++) add[i] += l.color[i] * k;
    }
    out = base.map((v, i) => v * ((ambient[i] + key[i] * sun) * ao + add[i]) + add[i] * 0.04) as Vec3;
  }
  const f = look.fog ? look.fog.amount(p[0], p[2]) : 0;
  const mist = f ? hex(look.fog!.color) : out;
  return out.map((v, i) => Math.min(1, v + (mist[i] - v) * f)) as Vec3;
}

export function bake(rigs: Rig[], look: Look): Soup {
  const soup: Soup = { pos: [], col: [] };
  for (const rig of rigs) {
    for (const part of rig.parts) {
      const centre = place([0, 0, 0], part, rig);
      for (const face of faces(part)) {
        const pts = face.pts.map((q) => place(q, part, rig));
        let normals: Vec3[];
        if (face.normals) {
          normals = face.normals.map((q) => ry(rx(turn(q, part.rot), rig.tilt), rig.rotY));
        } else {
          // Newell yöntemiyle yüz normali.
          let n: Vec3 = [0, 0, 0];
          pts.forEach((a, i) => {
            const b = pts[(i + 1) % pts.length];
            n = add(n, [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]);
          });
          n = unit(n);
          const mid = pts.reduce(add, [0, 0, 0] as Vec3).map((x) => x / pts.length) as Vec3;
          // Kapalı şekillerde normal dışarıya, düz yüzeylerde kameraya döner.
          const out = part.shape === 'quad' ? VIEW : [mid[0] - centre[0], mid[1] - centre[1], mid[2] - centre[2]];
          if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
          normals = pts.map(() => n);
        }
        const colors = pts.map((q, i) => paint(part.colors?.[i] ?? part.color, normals[i], q, look, part.glow));
        for (let i = 2; i < pts.length; i++) {
          soup.pos.push(...pts[0], ...pts[i - 1], ...pts[i]);
          soup.col.push(...colors[0], ...colors[i - 1], ...colors[i]);
        }
      }
    }
  }
  return soup;
}

/** Kameraya bakan yumuşak daireler; toplamalı karışımla çizilir (kenar siyah = görünmez). */
export function halos(glows: Glow[], yaw: number, pitch: number): Soup {
  const right: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up: Vec3 = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
  const soup: Soup = { pos: [], col: [] };
  const N = 14;
  for (const g of glows) {
    const c = hex(g.color);
    const ring = (i: number, r: number): Vec3 => {
      const a = (i / N) * Math.PI * 2;
      return g.pos.map((v, k) => v + (right[k] * Math.cos(a) + up[k] * Math.sin(a)) * r * g.radius) as Vec3;
    };
    const tone = (k: number) => c.map((v) => v * g.strength * k) as Vec3;
    const push = (p: Vec3, k: number) => { soup.pos.push(...p); soup.col.push(...tone(k)); };
    for (let i = 0; i < N; i++) {
      push(g.pos, 1); push(ring(i, 0.5), 0.45); push(ring(i + 1, 0.5), 0.45);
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
  for (const rig of rigs) {
    if (rig.flat) continue;
    for (const part of rig.parts) {
      if (Math.max(...part.size.slice(0, 3)) < 0.2) continue;
      const pts = faces(part).flatMap((f) => f.pts).map((q) => place(q, part, rig));
      if (Math.max(...pts.map((q) => q[1])) < 0.25) continue;
      const poly = hull(pts.map((q) => [q[0] + CAST[0] * q[1], q[2] + CAST[1] * q[1]] as [number, number]));
      for (let i = 2; i < poly.length; i++) {
        for (const q of [poly[0], poly[i - 1], poly[i]]) out.push(q[0], SHADOW_Y, q[1]);
      }
    }
  }
  return out;
}
