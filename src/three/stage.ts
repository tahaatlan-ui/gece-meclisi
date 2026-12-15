// "t anında sahnede ne nerede?" hesaplanır. three.js'e bağlı değildir.
import { CHARACTER_IDS, type CharacterId } from '../game/characters';
import type { NightEventKind } from '../game/events';
import { CUTSCENES, EVENT_GAP, type Beat } from './cutscenes';
import * as m from './models';
import type { Glow, Light, Look } from './mesh';
import type { Part, Vec3 } from './models';

export interface Rig {
  key: string;
  parts: Part[];
  pos: Vec3;
  rotY: number;
  /** Öne/arkaya devrilme (yere düşme). */
  tilt: number;
  scale: number;
  visible: boolean;
  /** Zemin gibi gölge düşürmeyen şeyler. */
  flat?: boolean;
  /** Gece renkleri farklıysa (aynı şekil). */
  night?: Part[];
}

export interface Camera {
  target: Vec3;
  /** Ekran genişliğine sığacak birim sayısı. */
  width: number;
  yaw: number;
  pitch: number;
  /** Ekranda her durumda görünmesi gereken yükseklik (dünya birimi). */
  height: number;
  /** Görüntü merkezinin hedeften ekranda ne kadar yukarıda olduğu. */
  center: number;
}

export interface Scenery {
  key: string;
  rigs: Rig[];
  look: Look;
  glows: Glow[];
  /** Ayrı ayrı hazırlanıp saklanan parçalar; yoksa `rigs` tek parçadır. */
  layers?: { key: string; rigs: Rig[] }[];
}

export interface Frame {
  /** Değişmeyen kısım; aynı `key` için tek kez kurulur. */
  scenery: Scenery;
  rigs: Rig[];
  /** Aynı köyün gece görünümü; verilirse gündüz ile gece arasında yumuşak geçiş yapılır. */
  night?: Scenery;
  /** Ev sahiplerinin adının yazılacağı noktalar; `body` dokunulacak ev gövdesidir. */
  labels: { id: string; pos: Vec3; body: Vec3 }[];
  camera: Camera;
}

/** Kameranın ekrandaki yerleşimi; `inset` sağdaki panelin kapladığı genişliktir. */
export function view({ target, width, height, center, yaw, pitch }: Camera, w: number, h: number, inset: number) {
  // Panelin solunda kalan alana hem enine hem boyuna sığdır.
  const zoom = Math.min((w - inset) / width, h / height);
  // Kamerayı ekranda sağa (panel payı) ve yukarı kaydır.
  const side = inset / 2 / zoom, flat = Math.cos(pitch);
  const look: Vec3 = [
    target[0] + Math.cos(yaw) * side - Math.sin(yaw) * Math.sin(pitch) * center,
    target[1] + flat * center,
    target[2] - Math.sin(yaw) * side - Math.cos(yaw) * Math.sin(pitch) * center,
  ];
  return { zoom, look };
}

/** Dünyadaki bir noktanın ekrandaki yeri. */
export function project(camera: Camera, w: number, h: number, inset: number, p: Vec3) {
  const { zoom, look } = view(camera, w, h, inset);
  const { yaw, pitch } = camera;
  const d = [p[0] - look[0], p[1] - look[1], p[2] - look[2]];
  return {
    x: w / 2 + (d[0] * Math.cos(yaw) - d[2] * Math.sin(yaw)) * zoom,
    y: h / 2 - (-d[0] * Math.sin(yaw) * Math.sin(pitch) + d[1] * Math.cos(pitch) - d[2] * Math.cos(yaw) * Math.sin(pitch)) * zoom,
    zoom,
  };
}

const rig = (key: string, parts: Part[], pos: Vec3, extra: Partial<Rig> = {}): Rig =>
  ({ key, parts, pos, rotY: 0, tilt: 0, scale: 1, visible: true, ...extra });

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Her seferinde aynı "rastgele" sayı: köy her telefonda aynı görünür. */
const noise = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---- Köy ----

export interface VillageInput {
  players: { id: string; character: CharacterId; alive: boolean }[];
  you: string;
  night: boolean;
  /** Gece gittiğin evin sahibi. */
  walkTo: string | null;
  selected: string | null;
}

/** Yerleşim ekrana göre verilir: u sağa, v yukarı (uzağa). */
const at = (u: number, v: number, y = 0): Vec3 => [(u - v) * Math.SQRT1_2, y, (-u - v) * Math.SQRT1_2];
const toUV = (x: number, z: number) => [(x - z) * Math.SQRT1_2, (-x - z) * Math.SQRT1_2];

/** Yuvarlak köy düzeni (yatay ekran). */
const RU = 10.9, RV = 9.9;
/** Süs ve fenerlerin yeri halkayla birlikte açılır. */
const SPREAD = 1.25;
const PLAZA: Vec3 = at(0, -2.4);
const HALL: Vec3 = at(0, 2.6);
const HALL_TURN = Math.PI / 4; // ön yüzü ekrana baksın

function lot(i: number, n: number) {
  const a = (i / n) * Math.PI * 2 + Math.PI / n;
  const u = Math.sin(a) * RU, v = Math.cos(a) * RV;
  // Üstteki ve yandaki evler merkeze döner (ön yüzü görünsün diye en çok 72°);
  // alttakiler merkeze dönseydi arkaları görünürdü, onlar kameraya yarım döner.
  const toCentre = Math.atan2(-u, v); // 0 = ekranın altı, + = sağ
  const turned = Math.abs(toCentre) <= 2 ? Math.max(-1.26, Math.min(1.26, toCentre)) : Math.sign(toCentre) * 0.79;
  const rotY = Math.PI / 4 + turned;
  const face: Vec3 = [Math.sin(rotY), 0, Math.cos(rotY)];
  const home = at(u, v);
  const door: Vec3 = [home[0] + face[0] * 1.9, 0, home[2] + face[2] * 1.9];
  return { home, rotY, door };
}

export const WALK = { go: 2.2, stay: 1.2 };
const COMMUTE = 3;

/** Kapıdan meydana, oradan hedefin kapısına ve geri. */
function walkPos(from: Vec3, to: Vec3, t: number): { pos: Vec3; rotY: number } {
  const via: Vec3 = [PLAZA[0] + 0.9, 0, PLAZA[2] + 0.9];
  const there = clamp(t / WALK.go);
  const back = clamp((t - WALK.go - WALK.stay) / WALK.go);
  const k = there - back;
  const [a, b, f] = k < 0.5 ? [from, via, k * 2] : [via, to, (k - 0.5) * 2];
  const p = mix(a, b, f);
  const moving = t < WALK.go || (back > 0 && back < 1);
  const dir = back > 0 ? -1 : 1;
  return {
    pos: [p[0], moving ? Math.abs(Math.sin(t * 11)) * 0.16 : 0, p[2]],
    rotY: Math.atan2((b[0] - a[0]) * dir, (b[2] - a[2]) * dir),
  };
}

const flat = (key: string, parts: Part[], pos: Vec3 = [0, 0, 0], extra: Partial<Rig> = {}): Rig => rig(key, parts, pos, { flat: true, ...extra });

/** Merkezden uzaklık: 1 = evlerin biraz dışı. */
const outward = (u: number, v: number) => Math.hypot(u / (RU + 1.7), v / (RV + 1.9));

type Point = [number, number];
const smooth = (k: number) => { const c = clamp(k); return c * c * (3 - 2 * c); };
/** Yumuşak değer gürültüsü: kare kare lekeler yerine geçişli tonlar. */
function soft(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), fx = smooth(x - i), fz = smooth(z - j);
  const a = noise(i, j) + (noise(i + 1, j) - noise(i, j)) * fx;
  const b = noise(i, j + 1) + (noise(i + 1, j + 1) - noise(i, j + 1)) * fx;
  return a + (b - a) * fz;
}
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const blend = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
const GRASS = [rgb('#64822a'), rgb('#7b942f')], DIRT = [rgb('#a98d66'), rgb('#bea17a')], STONE_EDGE = rgb('#8f7a5d');

/** Noktanın doğru parçasına uzaklığı. */
function toSegment([px, pz]: Point, [ax, az]: Point, [bx, bz]: Point): number {
  const dx = bx - ax, dz = bz - az;
  const k = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(px - ax - dx * k, pz - az - dz * k);
}

/** Noktalardan geçen kıvrımlı hat (Catmull-Rom). */
function curve(a: Point, b: Point, c: Point, d: Point, steps = 8): [Point, Point][] {
  const at4 = (t: number) => [0, 1].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t
    + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t)) as Point;
  return Array.from({ length: steps }, (_, k) => [at4(k / steps), at4((k + 1) / steps)] as [Point, Point]);
}

/**
 * Zemin tek bir renk alanıdır: çimen, patikalar ve meydan köşe renkleriyle birbirine karışır,
 * hiçbir yerde karo kenarı görünmez. Köyün içi ince, dışı seyrek örülür.
 */
function ground(n: number): Part[] {
  const flat2 = (p: Vec3): Point => [p[0], p[2]];
  const doors = Array.from({ length: n }, (_, i) => flat2(lot(i, n).door));
  const plaza = flat2(PLAZA);
  const roads: [Point, Point][] = [];
  doors.forEach((door, i) => {
    // Evden meydana hafif kıvrılan yol.
    const mid: Point = [(door[0] + plaza[0]) / 2 + (noise(i, 1) - 0.5) * 1.2, (door[1] + plaza[1]) / 2 + (noise(i, 2) - 0.5) * 1.2];
    roads.push(...curve(door, door, mid, plaza), ...curve(door, mid, plaza, plaza));
    // Kapıdan kapıya yuvarlak halka.
    roads.push(...curve(doors[(i + n - 1) % n], door, doors[(i + 1) % n], doors[(i + 2) % n]));
  });
  roads.push([plaza, [HALL[0] + 1.4, HALL[2] + 1.4]]);

  // Her noktada bütün yol parçalarını taramamak için parçalar 2 birimlik kovalara dağıtılır.
  const buckets = new Map<number, [Point, Point][]>();
  const bucket = (x: number, z: number) => Math.floor(x / 2) * 1000 + Math.floor(z / 2);
  for (const road of roads) {
    const [[ax, az], [bx, bz]] = road;
    for (let x = Math.floor((Math.min(ax, bx) - 3) / 2); x <= Math.floor((Math.max(ax, bx) + 3) / 2); x++) {
      for (let z = Math.floor((Math.min(az, bz) - 3) / 2); z <= Math.floor((Math.max(az, bz) + 3) / 2); z++) {
        const k = x * 1000 + z;
        buckets.get(k)?.push(road) ?? buckets.set(k, [road]);
      }
    }
  }
  // 3 birimden uzaktaki yol renge de örgüye de etki etmez.
  const roadAt = (p: Point) => {
    let best = 99;
    for (const [a, b] of buckets.get(bucket(p[0], p[1])) ?? []) best = Math.min(best, toSegment(p, a, b));
    return best;
  };
  const known = new Map<string, string>(); // komşu karolar köşeleri paylaşır
  const colorAt = (x: number, z: number): string => {
    const key = `${Math.round(x * 100)}:${Math.round(z * 100)}`;
    let c = known.get(key);
    if (!c) known.set(key, (c = mixAt(x, z)));
    return c;
  };
  const mixAt = (x: number, z: number): string => {
    const p: Point = [x, z];
    let color = blend(GRASS[0], GRASS[1], soft(x * 0.45, z * 0.45) * 0.7 + soft(x * 1.3 + 9, z * 1.3) * 0.3);
    const dirt = blend(DIRT[0], DIRT[1], soft(x * 1.1 + 4, z * 1.1 + 7));
    color = blend(color, dirt, 1 - smooth((roadAt(p) - 0.16) / 0.68));
    const centre = Math.hypot(x - plaza[0], z - plaza[1]);
    color = blend(color, dirt, 1 - smooth((centre - 2.9) / 0.8));
    // Meydanda iç içe iki taş halka.
    for (const r of [1.25, 2.95]) color = blend(color, STONE_EDGE, (1 - smooth(Math.abs(centre - r) / 0.32)) * 0.7);
    return '#' + color.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  };

  const parts: Part[] = [];
  const cell = (x: number, z: number, w: number) => {
    const pts: Vec3[] = [[x, 0, z], [x + w, 0, z], [x + w, 0, z + w], [x, 0, z + w]];
    parts.push({ ...m.quad(pts, '#64822a'), colors: pts.map((q) => colorAt(q[0], q[2])) });
  };
  const S = 1.2, span = 28;
  for (let i = -span; i <= span; i++) {
    for (let j = -span; j <= span; j++) {
      const [u, v] = toUV((i + 0.5) * S, (j + 0.5) * S);
      if (Math.abs(u) > 25 || v < -22 || v > 25) continue;
      // Yol ve meydan kenarı ince, düz çimen kaba örülür.
      const mid: Point = [(i + 0.5) * S, (j + 0.5) * S];
      const near = Math.min(roadAt(mid), Math.hypot(mid[0] - plaza[0], mid[1] - plaza[1]) - 3);
      const parts1 = near < 1.3 ? 5 : outward(u, v) > 1.45 ? 1 : 3;
      const w = S / parts1;
      for (let a = 0; a < parts1; a++) for (let b = 0; b < parts1; b++) cell(i * S + a * w, j * S + b * w, w);
    }
  }
  return parts;
}

const grounds = new Map<number, Part[]>();
const groundOf = (n: number) => grounds.get(n) ?? grounds.set(n, ground(n)).get(n)!;
let woods: Rig[] | null = null;

/** Köyü saran çam ormanı; dışarı doğru seyrelip mor sise karışır. */
function forest(): Rig[] {
  const rigs: Rig[] = [];
  for (let row = 0; row < 33; row++) {
    for (let col = 0; col < 33; col++) {
      const u = -23 + col * 1.4 + (row % 2) * 0.7 + (noise(row, col) - 0.5) * 0.8;
      const v = -21 + row * 1.4 + (noise(col, row) - 0.5) * 0.8;
      const e = outward(u, v);
      if (e < 1.03 + noise(row + 7, col + 3) * 0.16) continue;
      // Köyün hemen çevresinde resimdeki gibi öbek öbek çam, dışarıda sık orman.
      if (e < 1.3 && noise(Math.floor(row / 3), Math.floor(col / 2) + 21) < 0.5) continue;
      if (noise(col + 11, row) < 0.08) continue;
      const tone = Math.floor(noise(row, col + 9) * 3);
      rigs.push(rig(`f${row}-${col}`, noise(col + 2, row) > 0.05 ? m.pine(tone) : m.oak(tone), at(u, v), {
        scale: 0.7 + noise(col, row + 5) * 0.55, rotY: noise(row, col + 1) * 6,
      }));
    }
  }
  return rigs;
}

type Deco = [(() => Part[]), number, number, number?];
const DECOR: Deco[] = [
  [m.well, -4.6, 0.6], [m.stall, 4.6, 0.4, 0.78], [m.hay, -5.4, -3], [m.hay, -4.8, -3.8, 0.6], [m.cart, 5, -3.2, 0.5],
  [m.stump, 3.4, 4.6], [m.rock, -4.2, 4.4], [m.rock, 2.4, -6], [m.bush, -2.6, -5.8], [m.bush, 4.6, 3.2], [m.bush, -5.8, 2], [m.bush, 6, -1.2], [m.bush, -6.2, -0.8],
  [m.flowerPatch, -3.6, 2.6], [m.flowerPatch, 3.6, 2.2], [m.flowerPatch, -1.4, -6.1], [m.flowerPatch, 1.2, -6.3], [m.flowerPatch, 0, 5.4], [m.flowerPatch, 5.6, 1.6],
  [m.fence, -2.4, 5.2, 0.78], [m.fence, 2.4, 5.2, -0.78], [m.fence, -5.8, -2, -0.78], [m.fence, 5.8, -2.1, 0.78],
];
const LAMPS: [number, number][] = [[-3.6, -0.6], [3.6, -4.4], [-3.6, -4.4], [3.6, -0.6], [0, -7.2], [-5.6, 3.2], [5.6, 3.2]];

/** Evin kendi koordinatındaki ışık veren noktalar: [x, y, z, yarıçap, parıltı]. */
const HOUSE_GLOWS: [number, number, number, number, number][] = [
  [0.55, 1.0, 1.15, 3.1, 0.75], [-0.22, 0.95, 1.55, 2.6, 0.45], [1.3, 1.0, 0.05, 2.3, 0.65], [-1.3, 1.0, 0.05, 2.3, 0.5], [-0.22, 2.0, 1.45, 1.4, 0.55],
];
const WARM: Vec3 = [1.25, 0.72, 0.26];

const sceneryCache = new Map<string, Scenery>();

function scenery(input: { players: VillageInput['players']; isDark: boolean }): Scenery {
  const p = m.palette(input.isDark);
  const key = `village:${input.isDark}:` + input.players.map((x) => `${x.character}${x.alive ? '' : '†'}`).join(',');
  const cached = sceneryCache.get(key);
  if (cached) return cached;

  const n = input.players.length;
  const lights: Light[] = [];
  const glows: Glow[] = [];
  const glow = (pos: Vec3, radius: number, strength: number, color = '#ff9a2e') => {
    if (p.dark) glows.push({ pos, radius, color, strength: strength * 0.6 });
  };
  const rigs: Rig[] = [flat('firering', m.fireRing(), PLAZA), ...(woods ??= forest())];
  DECOR.forEach(([model, u, v, rotY = 0], i) => rigs.push(rig(`d${i}`, model(), at(u * SPREAD, v * SPREAD), { rotY })));
  LAMPS.forEach(([u, v], i) => {
    const pos = at(u * SPREAD, v * SPREAD);
    rigs.push(rig(`lamp${i}`, m.lamp(p), pos));
    lights.push({ pos: [pos[0], 1.6, pos[2]], radius: 3, color: WARM });
    glow([pos[0] + 0.2, 1.7, pos[2] + 0.2], 0.9, 0.7);
  });

  rigs.push(rig('hall', m.hall(p), HALL, { rotY: HALL_TURN }));
  for (const [x, y, z, r] of [[-1.18, 1.25, 1.6, 3.4], [1.18, 1.25, 1.6, 3.4], [0, 2.6, 2.1, 1.8], [0, 0.9, 2.2, 3]]) {
    const c = Math.cos(HALL_TURN), s = Math.sin(HALL_TURN);
    const pos: Vec3 = [HALL[0] + x * c + z * s, y, HALL[2] - x * s + z * c];
    lights.push({ pos, radius: r, color: WARM });
    glow(pos, r * 0.36, 0.65);
  }
  lights.push({ pos: [PLAZA[0], 1, PLAZA[2]], radius: 5.6, color: [1.5, 0.78, 0.24] });
  glow([PLAZA[0], 0.8, PLAZA[2]], 2, 0.8);

  // Her ev ayrı bir parça: biri ölünce yalnızca onun evi ve zemin yeniden hazırlanır.
  const shared = rigs.length;
  const houses: { key: string; rigs: Rig[] }[] = [];
  input.players.forEach((pl, i) => {
    const s = lot(i, n);
    const first = rigs.length;
    rigs.push(rig(`house-${pl.id}`, m.house(p, m.characterColor(pl.character), i), s.home, { rotY: s.rotY, scale: 0.94 }));
    if (!pl.alive) {
      rigs.push(rig(`grave-${pl.id}`, m.grave(), s.door, { rotY: s.rotY }));
    }
    houses.push({ key: `house:${n}:${i}:${pl.character}:${pl.alive}`, rigs: rigs.slice(first) });
    const c = Math.cos(s.rotY), si = Math.sin(s.rotY);
    for (const [x, y, z, r, k] of HOUSE_GLOWS) {
      const pos: Vec3 = [s.home[0] + (x * c + z * si) * 0.94, y * 0.96, s.home[2] + (-x * si + z * c) * 0.94];
      // Ölünün evinde ışık yanmaz.
      if (!pl.alive) continue;
      lights.push({ pos, radius: r, color: WARM });
      glow(pos, 0.8, k);
    }
  });

  // Köyün çevresinde mor sis bulutları.
  if (p.dark) {
    // Ekranın köşe ve kenarlarında, ağaçların üstünde süzülen mor bulutlar.
    for (const [u, v, r] of [[-15, 9, 5], [-11, 12, 3.6], [15, 9.5, 4.8], [9, 13, 3.4], [-17, -1, 4], [18, 0, 4.2], [-14, -10, 4.6], [15, -10, 4.6]]) {
      const pos = at(u * 1.2, v * 1.2, 3.2);
      glows.push({ pos, radius: r, color: '#8a4596', strength: 0.36 });
      glows.push({ pos: [pos[0] + 1.3, 2.6, pos[2] - 0.9], radius: r * 0.62, color: '#9a4f8c', strength: 0.26 });
    }
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, e = 2.05 + noise(i, 3) * 0.6;
      const pos = at(Math.sin(a) * (RU + 1.9) * e * 0.8, Math.cos(a) * (RV + 2.2) * e, 0.5 + noise(i, 7) * 2);
      glows.push({ pos, radius: 2.6 + noise(i, 9) * 2.4, color: '#7a3d86', strength: 0.34 });
    }
  }

  const floor = flat('ground', groundOf(n));
  const mask = input.players.map((x) => (x.alive ? 1 : 0)).join('');
  const layers = [
    { key: `ground:${n}:${mask}`, rigs: [floor] },
    { key: `static:${n}`, rigs: rigs.slice(0, shared) },
    ...houses,
  ];
  const result: Scenery = {
    key, rigs: [floor, ...rigs], glows, layers,
    look: {
      dark: p.dark, lights,
      fog: { color: p.sky, amount: (x, z) => { const [u, v] = toUV(x, z); return clamp((outward(u, v) - 1.45) / 1.1) * (p.dark ? 0.82 : 0.55); } },
    },
  };
  if (sceneryCache.size >= 6) sceneryCache.clear();
  sceneryCache.set(key, result);
  return result;
}

const MARK: Part[] = [m.cone(0.3, 0.6, [0, 0, 0], '#ff3b55', 4, [Math.PI, 0, 0], true)];
/** Kendi evinin çevresindeki ince, soluk altın halka. */
const HOME_RING: Part[] = Array.from({ length: 44 }, (_, i) =>
  m.ball(0.045, [Math.sin((i / 44) * Math.PI * 2) * 1.8, 0, Math.cos((i / 44) * Math.PI * 2) * 1.8], '#d9b266', 5, true));
const ME: Part[] = [m.cone(0.16, 0.3, [0, 0, 0], '#ffffff', 4, [Math.PI, 0, 0], true)];
const puff = (tone: string): Part[] => [
  m.ball(0.34, [0, 0, 0], tone, 8), m.ball(0.24, [0.28, -0.06, 0.05], tone, 8), m.ball(0.2, [-0.26, -0.1, -0.04], tone, 8),
].map((part) => ({ ...part, glow: true }));
const PUFF = { dark: puff('#8b7478'), light: puff('#d9cbc4') };

export function villageFrame(input: VillageInput, t: number): Frame {
  const n = input.players.length;
  const rigs: Rig[] = [rig('flames', m.flames, PLAZA, { rotY: t * 1.7, scale: 1 + Math.sin(t * 9) * 0.08 })];
  const labels: Frame['labels'] = [];

  // Meclis bacalarından yükselen duman
  [-1.5, 1.5].forEach((x, c) => {
    const bx = HALL[0] + x * Math.cos(HALL_TURN) - 0.75 * Math.sin(HALL_TURN);
    const bz = HALL[2] - x * Math.sin(HALL_TURN) - 0.75 * Math.cos(HALL_TURN);
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.16 + i / 4 + c * 0.13) % 1;
      rigs.push(rig(`smoke${c}${i}`, PUFF.light, [bx - k * 0.9, 4.4 + k * 2.1, bz + k * 0.5], { scale: 0.2 + Math.sin(k * Math.PI) * 0.65, night: PUFF.dark }));
    }
  });

  input.players.forEach((pl, i) => {
    const s = lot(i, n);
    const mine = pl.id === input.you;
    // Gündüz herkes meydanda ateşin çevresinde; gece yalnızca sen dışarıdasın.
    const a = (i / n) * Math.PI * 2 + 0.3;
    const gather: Vec3 = [PLAZA[0] + Math.sin(a) * 2.25, 0, PLAZA[2] + Math.cos(a) * 2.25];
    let pos = input.night ? s.door : gather;
    let rotY = input.night ? s.rotY : Math.atan2(PLAZA[0] - gather[0], PLAZA[2] - gather[2]);
    const target = input.players.findIndex((x) => x.id === input.walkTo);
    const walking = mine && input.night && target >= 0 && target !== i && t < WALK.go * 2 + WALK.stay;
    if (walking) ({ pos, rotY } = walkPos(s.door, lot(target, n).door, t));

    // Akşam herkes meydandan evine, sabah evinden meydana yürür.
    const commuting = input.walkTo === null && t < COMMUTE;
    if (commuting) {
      const k = smooth(t / COMMUTE);
      const [from, to] = input.night ? [gather, s.door] : [s.door, gather];
      pos = mix(from, to, k);
      pos[1] = Math.abs(Math.sin(t * 11 + i)) * 0.12;
      rotY = Math.atan2(to[0] - from[0], to[2] - from[2]);
    }
    // Gece herkes evinde; sen yalnızca bir eve gidip gelirken görünürsün.
    const visible = pl.alive && (!input.night || walking || commuting);
    rigs.push(rig(`player-${pl.id}`, m.character(pl.character), pos, { rotY, visible }));
    rigs.push(rig(`mark-${pl.id}`, MARK, [s.home[0], 5 + Math.sin(t * 4) * 0.15, s.home[2]], { visible: input.selected === pl.id, rotY: t * 2 }));
    rigs.push(rig(`me-${pl.id}`, ME, [pos[0], 2.35 + Math.sin(t * 3) * 0.08, pos[2]], { visible: mine && visible }));
    if (mine && pl.alive) {
      rigs.push(rig('myhome', HOME_RING, [s.home[0], 0.06, s.home[2]]));
    }
    labels.push({ id: pl.id, pos: [s.home[0], 3.55, s.home[2]], body: [s.home[0], 1.3, s.home[2]] });
  });

  return { scenery: scenery({ players: input.players, isDark: false }), night: scenery({ players: input.players, isDark: true }), rigs, labels, camera: { target: [0, 0, 0], width: 26, height: 16.8, center: 1, yaw: Math.PI / 4, pitch: 0.66 } };
}

// ---- Ana menü arka planı ----

const MENU_PLAYERS = CHARACTER_IDS.slice(0, 10).map((character) => ({ id: character, character, alive: true }));

/** Menünün arkasındaki köy: köylüler ateşin çevresinde dolaşır, kamera usulca yaklaşıp uzaklaşır. */
export function menuFrame(t: number): Frame {
  const frame = villageFrame({ players: MENU_PLAYERS, you: '', night: false, walkTo: null, selected: null }, t);
  const rigs = frame.rigs.map((r) => {
    const i = MENU_PLAYERS.findIndex((p) => r.key === `player-${p.id}`);
    if (i < 0) return r;
    const a = (i / MENU_PLAYERS.length) * Math.PI * 2 + t * 0.14;
    const pos: Vec3 = [PLAZA[0] + Math.sin(a) * 2.35, Math.abs(Math.sin(t * 5 + i)) * 0.09, PLAZA[2] + Math.cos(a) * 2.35];
    // Yürüdüğü yöne bakar.
    return { ...r, pos, rotY: a + Math.PI / 2 };
  });
  const breathe = Math.sin(t * 0.09);
  const camera = { ...frame.camera, width: 25.6 + breathe * 1.1, height: 16.4 + breathe * 0.7, target: [Math.sin(t * 0.05) * 0.6, 0, 0] as Vec3 };
  return { ...frame, rigs, labels: [], camera };
}

// ---- Gece olayları: yalnızca evinin penceresinden görünür ----

const HOME: Vec3 = [0.5, 0, -0.55];
const OUTSIDE: Vec3 = [-2.6, 0, -0.55];
const NEAR: Vec3 = [-0.42, 0, -0.55];
const PLUS_GREEN = '#54ff86';
const BIG = 1.35;

const plus: Part[] = [m.box([0.34, 0.11, 0.1], [0, 0, 0], PLUS_GREEN, undefined, true), m.box([0.11, 0.34, 0.1], [0, 0, 0], PLUS_GREEN, undefined, true)];
const knife: Part[] = [m.box([0.5, 0.09, 0.04], [0.26, 0, 0], '#f2f5ff', undefined, true), m.box([0.18, 0.13, 0.09], [-0.07, 0, 0], '#4a3020')];
const bolt: Part[] = [m.box([0.6, 0.06, 0.06], [0, 0, 0], '#f4e2a8', undefined, true), m.cone(0.11, 0.22, [0.38, 0, 0], '#e8ecf5', 4, [0, 0, -Math.PI / 2])];
const shieldParts: Part[] = [m.cyl(0.55, 0.1, [0, 0, 0], '#7f9bd0', 6, [Math.PI / 2, 0, 0]), m.cyl(0.36, 0.12, [0, 0, 0.02], '#b9cdf2', 6, [Math.PI / 2, 0, 0]), m.ball(0.14, [0, 0, 0.1], '#ffd75a', 8)];
const jaw: Part[] = [-0.45, -0.15, 0.15, 0.45].map((x) => m.cone(0.13, 0.55, [x, 0, 0], '#d8dbe4', 4));
const halo: Part[] = Array.from({ length: 12 }, (_, i) => m.ball(0.08, [Math.sin(i * 0.524) * 0.7, 0, Math.cos(i * 0.524) * 0.25], '#8fe4ff', 6, true));
const flash: Part[] = [m.ball(1, [0, 0, 0], '#ffb02e', 10, true), m.ball(0.62, [0, 0.1, 0.5], '#ffe57a', 9, true)];
const shard: Part[] = [m.box([0.2, 0.2, 0.2], [0, 0, 0], '#ff6a1f', [0.5, 0.5, 0], true)];
const bar: Part[] = [m.box([1.9, 0.15, 0.12], [0, 0, 0], '#e8354a', [0, 0, 0.5], true), m.box([1.9, 0.15, 0.12], [0, 0, 0], '#e8354a', [0, 0, -0.5], true)];
const slash: Part[] = [m.box([1.5, 0.1, 0.05], [0, 0, 0], '#ff4a5a', [0, 0, -0.7], true), m.box([1.0, 0.06, 0.05], [0.2, -0.2, 0], '#ff8a94', [0, 0, -0.7], true)];

/** Pencere: genişlik -1.45..1.45, yükseklik 1.05..2.95. İçerisi modellenmez. */
function facade(isDark: boolean, color: string): Rig[] {
  const p = m.palette(isDark);
  const wall = '#94552f', beam = '#59321f', stone = '#8b7a70';
  const parts: Part[] = [
    m.box([2.55, 4.1, 0.3], [-2.725, 2.05, 0], wall), m.box([2.55, 4.1, 0.3], [2.725, 2.05, 0], wall),
    m.box([2.9, 1.05, 0.3], [0, 0.525, 0], wall), m.box([2.9, 1.15, 0.3], [0, 3.52, 0], wall),
    // pencere çerçevesi
    m.box([3.15, 0.16, 0.12], [0, 3.0, 0.2], beam), m.box([3.15, 0.16, 0.12], [0, 1.02, 0.2], beam),
    m.box([0.14, 2.1, 0.12], [-1.5, 2.0, 0.2], beam), m.box([0.14, 2.1, 0.12], [1.5, 2.0, 0.2], beam),
    m.box([0.05, 1.95, 0.04], [0, 2.0, 0.17], beam), m.box([2.9, 0.05, 0.04], [0, 2.35, 0.17], beam),
    // panjurlar
    ...[-1, 1].flatMap((s) => [
      m.box([0.62, 2.05, 0.09], [s * 1.92, 2.0, 0.24], '#2f5268'),
      ...[1.3, 1.65, 2.0, 2.35, 2.7].map((y) => m.box([0.5, 0.06, 0.03], [s * 1.92, y, 0.31], '#203b4c')),
    ]),
    // denizlik ve çiçek saksısı
    m.box([3.3, 0.14, 0.4], [0, 0.9, 0.3], stone), m.box([2.7, 0.3, 0.34], [0, 0.68, 0.38], '#9a6236'),
    ...Array.from({ length: 16 }, (_, i) => m.ball(0.09 + (i % 3) * 0.02, [-1.25 + i * 0.167, 0.86 + (i % 2) * 0.05, 0.5], i % 3 === 0 ? '#ff6f91' : i % 3 === 1 ? '#ffe066' : '#5cae3c', 6)),
    // kirişler, taş temel, saçak
    ...[-2.55, 2.55].map((x) => m.box([0.2, 4.1, 0.1], [x, 2.05, 0.18], beam)),
    m.box([8, 0.18, 0.12], [0, 3.55, 0.2], beam),
    ...Array.from({ length: 24 }, (_, i) => m.box([0.62, 0.24, 0.2], [-3.6 + (i % 12) * 0.66 + (i > 11 ? 0.3 : 0), 0.13 + (i > 11 ? 0.26 : 0), 0.2], i % 3 === 0 ? '#c8c5bd' : i % 3 === 1 ? '#a7a49d' : '#b9b6af')),
    ...Array.from({ length: 3 }, (_, row) => Array.from({ length: 19 }, (_, i) =>
      m.box([0.42, 0.34, 0.12], [-4 + i * 0.44 + (row % 2) * 0.22, 4.12 + row * 0.3, 0.55 - row * 0.2], m.shade('#68392a', (i + row) % 2 ? 0.82 : 1.05), [-0.5, 0, 0]))).flat(),
    // Ev sahibinin rengindeki sancak
    m.box([0.62, 0.9, 0.06], [2.92, 2.55, 0.3], color), m.box([0.62, 0.12, 0.08], [2.92, 2.82, 0.3], '#ffe9b0'), m.box([0.82, 0.08, 0.12], [2.92, 3.04, 0.3], beam),
    m.box([8.2, 0.12, 0.2], [0, 3.95, 0.66], beam),
  ];
  return [
    flat('yard', [m.box([26, 0.04, 8], [0, -0.02, 1], '#6f8a2c'), m.box([26, 0.02, 1.2], [0, 0.011, 1.6], '#b59a76')]),
    rig('facade', parts, [0, 0, 0]),
    rig('barrel', [m.taper(0.34, 0.34, 0.85, [0, 0.42, 0], '#9a6236', 12), m.cyl(0.37, 0.07, [0, 0.22, 0], '#565b69', 12), m.cyl(0.37, 0.07, [0, 0.64, 0], '#565b69', 12)], [2.3, 0, 0.75]),
    rig('bushL', m.bush(), [-2.35, 0, 0.8], { scale: 1.4 }), rig('rockR', m.rock(), [1.5, 0, 1.2]),
    rig('flowersL', m.flowerPatch(), [-1.0, 0, 1.3]),
    ...[-3.9, 3.9, -5.6, 5.6, -7.4, 7.4].map((x, i) => rig(`side${i}`, m.pine(i % 3), [x, 0, 0.2 - (i % 4 > 1 ? 1 : 0)], { scale: 1.5 + (i % 3) * 0.2 })),
    ...[-8.5, -6.8, -5.1, -3.4, -1.7, 0, 1.7, 3.4, 5.1, 6.8, 8.5].map((x, i) => rig(`back${i}`, m.pine(i % 3), [x, 2.4, -3], { scale: 1.7 })),
    rig('lantern', m.lamp(p), [-2.9, 0, 1.1], { scale: 1.1 }),
  ];
}

/** Pencerenin içindeki ışığın alabileceği renkler. */
const LIGHTS = ['#ffcf73', '#1b2036', '#9fe8a8', '#ff8a2a', '#ff6b5e'];
const PANES = LIGHTS.map((color) => [m.box([3.4, 2.4, 0.1], [0, 2.0, -1.3], color, undefined, true)]);
const facades = new Map<string, Rig[]>();

interface State {
  me: Vec3; meTilt: number;
  shade: Vec3; shadeOn: boolean;
  knife: number; bolt: number; shield: boolean; jaws: number;
  plus: number; halo: number; blast: number; bar: boolean; shake: number;
  lightOut: boolean;
}

const fresh = (): State => ({
  me: HOME, meTilt: 0, shade: OUTSIDE, shadeOn: false, knife: -1, bolt: -1, shield: false,
  jaws: -1, plus: -1, halo: -1, blast: -1, bar: false, shake: 0, lightOut: false,
});

function apply(s: State, b: Beat, p: number, running: boolean): void {
  switch (b.action) {
    case 'kapidanGir':
      s.shadeOn = true;
      s.shade = mix(OUTSIDE, NEAR, p);
      break;
    case 'bicakla':
      if (running) { s.knife = p; s.shade = mix(NEAR, HOME, Math.sin(p * Math.PI) * 0.45); }
      break;
    case 'atesEt': if (running) s.bolt = p; break;
    case 'iyilestir': if (running) s.shade = [NEAR[0], Math.abs(Math.sin(p * 12)) * 0.12, NEAR[2]]; break;
    case 'yesilArtilar': s.plus = p; if (p > 0.5) s.shadeOn = false; break;
    case 'engelle': s.bar = true; s.shade = mix(NEAR, [-0.15, 0, -0.5], p); break;
    case 'tuzakKapan': s.jaws = clamp(p * 3); break;
    case 'kalkan': s.shield = true; break;
    case 'yelek': s.halo = p; break;
    case 'patlama':
      if (running) { s.blast = p; s.shake = (1 - p) * 0.16; }
      else s.lightOut = true;
      break;
    case 'yereDus':
      s.meTilt = -p * 0.5;
      s.me = [HOME[0] + p * 0.3, -p * p * 2.6, HOME[2]];
      if (p >= 1) s.lightOut = true;
      break;
    case 'kac':
      s.shade = mix(NEAR, OUTSIDE, p);
      if (p >= 1) s.shadeOn = false;
      break;
  }
}

/** Olaylar sırayla oynar; t saniye. Son kare olduğu gibi kalır. */
export function cutsceneFrame(events: NightEventKind[], character: CharacterId, isDark: boolean, t: number): Frame {
  let left = t * 1000;
  let s = fresh();
  let kind = events[0];
  for (let i = 0; i < events.length; i++) {
    s = fresh();
    kind = events[i];
    for (const b of CUTSCENES[events[i]]) {
      if (left <= 0) break;
      apply(s, b, clamp(left / b.ms), left < b.ms);
      left -= b.ms;
    }
    left -= EVENT_GAP;
    if (left <= 0) break;
  }

  const jitter = Math.sin(t * 70) * s.shake;
  // Tuzak gölgeye kapanır; gölge yoksa (yakalanan sensen) sana.
  const caught = s.shadeOn ? s.shade : HOME;
  const gap = 1.1 - 0.75 * s.jaws;
  // Pencerenin içindeki ışık: olayın rengine göre değişir.
  const glow = s.lightOut ? '#1b2036' : s.plus >= 0 ? '#9fe8a8' : s.blast >= 0 ? '#ff8a2a' : s.knife > 0.35 && s.knife < 0.75 ? '#ff6b5e' : '#ffcf73';
  const rigs: Rig[] = [
    ...LIGHTS.map((color, i) => flat(`light${i}`, PANES[i], [0, 0, 0], { visible: color === glow })),
    rig('me', m.character(character), [s.me[0] + jitter, s.me[1], s.me[2]], { rotY: -0.45, tilt: s.meTilt, scale: BIG, visible: s.me[1] > -2.2 }),
    rig('shade', m.shadow(), s.shade, { rotY: 0.8, visible: s.shadeOn, scale: BIG }),
    rig('knife', knife, [s.shade[0] + 0.45, 1.45, -0.2], { visible: s.knife >= 0 }),
    rig('slash', slash, [HOME[0] - 0.1, 1.7, -0.15], { visible: kind === 'died' && s.knife > 0.4 && s.knife < 0.8 }),
    rig('bolt', bolt, mix([s.shade[0] + 0.5, 1.55, -0.3], [HOME[0], 1.55, -0.3], clamp(s.bolt)), { visible: s.bolt >= 0 }),
    rig('shield', shieldParts, [0.02, 1.55, -0.15], { visible: s.shield }),
    rig('jawA', jaw, [caught[0] + 0.05, 1.35 - gap * 0.7, -0.12], { visible: s.jaws >= 0 }),
    rig('jawB', jaw, [caught[0] + 0.05, 1.7 + gap * 0.7, -0.12], { visible: s.jaws >= 0, rotY: Math.PI, tilt: Math.PI }),
    rig('halo', halo, [HOME[0], 1.55 + Math.sin(t * 8) * 0.25, HOME[2] + 0.2], { visible: s.halo >= 0 }),
    rig('bar', bar, [0, 2.0, 0.34], { visible: s.bar }),
    rig('flash', flash, [0.2, 2.0, 0], { visible: s.blast >= 0 && s.blast < 0.6, scale: 0.3 + clamp(s.blast) * 2.4 }),
  ];
  for (let i = 0; i < 10; i++) {
    const rise = (Math.max(0, s.plus) * 1.6 + i * 0.1) % 1;
    rigs.push(rig(`plus${i}`, plus, [HOME[0] - 0.2 + Math.sin(i * 2.4) * 0.9, 1.1 + rise * 2.6, 0.35 + (i % 3) * 0.12],
      { visible: s.plus >= 0, scale: 0.7 + (i % 3) * 0.2 }));
    const d = clamp(s.blast) * 3;
    rigs.push(rig(`shard${i}`, shard, [
      0.2 + Math.sin(i * 0.63) * d, Math.max(0.1, 2 + Math.cos(i * 0.63) * d - d * d * 0.25), 0.3 + d * 0.5,
    ], { visible: s.blast >= 0, rotY: d * 3, tilt: d }));
  }
  const color = m.characterColor(character);
  const key = `window:${isDark}:${color}`;
  if (!facades.has(key)) facades.set(key, facade(isDark, color));
  return {
    scenery: {
      key, rigs: facades.get(key)!,
      look: { dark: isDark, lights: [{ pos: [0, 2, 1.1], radius: 4.2, color: WARM }, { pos: [-2.9, 1.8, 1.4], radius: 3, color: WARM }] },
      glows: isDark ? [{ pos: [-2.9, 1.83, 1.4], radius: 0.8, color: '#ff9a2e', strength: 0.55 }, { pos: [0, 2, 0.7], radius: 2.6, color: '#ff8a26', strength: 0.16 }] : [],
    },
    rigs, labels: [],
    camera: { target: [jitter * 0.5, 2.15, 0], width: 6.2, height: 4.7, center: 0, yaw: 0, pitch: 0.1 },
  };
}

// ---- İdam sahnesi: herkes görür, asılan kendi renkleriyle görünür ----

export const GALLOWS_SECONDS = 4.6;
/** Kapağın açıldığı an (sn); ses de bu anda çalar. */
export const TRAPDOOR_AT = 2.4;

const DECK = 1.2;
const WOOD = '#6b3f26', DARK_WOOD = '#47291a';
const rope: Part[] = [m.box([0.06, 0.95, 0.06], [0, 3.72, 0], '#c9a86a')];
const noose: Part[] = Array.from({ length: 14 }, (_, i) =>
  m.ball(0.05, [Math.sin(i * 0.449) * 0.2, 3.06 + Math.cos(i * 0.449) * 0.24, 0], '#c9a86a', 6));
/** Menteşesi arkada; öne doğru uzanır, devrilince aşağı açılır. */
const hatch: Part[] = [m.box([1.1, 0.1, 1.0], [0, 0, 0.5], '#8a5531'), m.box([0.9, 0.03, 0.08], [0, 0.07, 0.5], DARK_WOOD)];

const gallowsScenery: Part[] = [
  // güverte: ortada kapak boşluğu
  m.box([1.5, 0.16, 1.5], [-1.3, DECK - 0.08, 0], WOOD), m.box([1.5, 0.16, 1.5], [1.3, DECK - 0.08, 0], WOOD),
  m.box([1.1, 0.16, 0.3], [0, DECK - 0.08, -0.6], WOOD),
  // ön etek: düşen karakter bunun arkasında kaybolur
  ...Array.from({ length: 9 }, (_, i) => m.box([0.44, 1.08, 0.1], [-1.84 + i * 0.46, 0.54, 0.74], i % 2 ? WOOD : DARK_WOOD)),
  // direkler ve kiriş
  m.box([0.2, 3.3, 0.2], [-1.35, 2.85, -0.35], DARK_WOOD), m.box([0.2, 3.3, 0.2], [1.35, 2.85, -0.35], DARK_WOOD),
  m.box([3.1, 0.22, 0.24], [0, 4.45, -0.25], DARK_WOOD),
  // basamaklar
  ...[0, 1, 2].map((i) => m.box([0.5, 0.3 * (i + 1), 1.1], [-3.05 + i * 0.4, 0.15 * (i + 1), 0], WOOD)),
];
const gallowsCache = new Map<string, Rig[]>();

export function gallowsFrame(character: CharacterId, isDark: boolean, t: number): Frame {
  const open = clamp((t - TRAPDOOR_AT) / 0.22);
  const fall = clamp((t - TRAPDOOR_AT - 0.1) / 0.45);
  const y = DECK - fall * fall * 3.4;
  // Kapak açılınca ip sallanır ve yavaşça durur.
  const swing = t > TRAPDOOR_AT ? Math.sin((t - TRAPDOOR_AT) * 7) * 0.12 * Math.exp(-(t - TRAPDOOR_AT) * 1.2) : 0;

  const key = `gallows:${isDark}`;
  if (!gallowsCache.has(key)) {
    const p = m.palette(isDark);
    gallowsCache.set(key, [
      flat('ground', [m.box([26, 0.04, 12], [0, -0.02, 0], '#55702a'), m.cyl(3.4, 0.02, [0, 0.01, 0], '#a88f6e', 24)]),
      rig('gallows', gallowsScenery, [0, 0, 0]),
      ...[-10, -8.3, -6.6, -4.9, -3.2, -1.5, 0.2, 1.9, 3.6, 5.3, 7, 8.7, 10.4].map((x, i) => rig(`tree${i}`, m.pine(i % 3), [x, 0.6 + (i % 2) * 0.5, -3.4 - (i % 2)], { scale: 1.6 + (i % 3) * 0.15 })),
      rig('lampL', m.lamp(p), [-3.7, 0, 0.6], { scale: 1.3 }), rig('lampR', m.lamp(p), [3.3, 0, 0.6], { scale: 1.3 }),
      rig('bush', m.bush(), [2.6, 0, 1.1], { scale: 1.2 }), rig('rock', m.rock(), [-2.4, 0, 1.3]),
    ]);
  }

  return {
    scenery: {
      key, rigs: gallowsCache.get(key)!,
      look: { dark: isDark, lights: [{ pos: [-3.7, 2.2, 1.1], radius: 4.5, color: WARM }, { pos: [3.3, 2.2, 1.1], radius: 4.5, color: WARM }] },
      glows: isDark ? [-3.7, 3.3].map((x) => ({ pos: [x, 2.16, 0.9] as Vec3, radius: 1.1, color: '#ff9a2e', strength: 0.5 })) : [],
    },
    rigs: [
      rig('me', m.character(character), [0, y, 0.05], { scale: 1.1, visible: fall < 0.95 }),
      rig('hatch', hatch, [0, DECK - 0.06, -0.45], { tilt: open * 1.45 }),
      rig('rope', rope, [swing * 0.5, 0, -0.3]),
      rig('noose', noose, [swing, 0, -0.3]),
    ],
    labels: [],
    camera: { target: [0, 2.15, 0], width: 8.4, height: 5.4, center: 0, yaw: 0, pitch: 0.2 },
  };
}
