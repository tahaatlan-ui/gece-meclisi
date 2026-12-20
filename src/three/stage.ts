// "t anında sahnede ne nerede?" hesaplanır. three.js'e bağlı değildir.
import { REPLAY, timeline, type Step } from '../game/replay';
import { LAMP_COUNT } from '../game/ghost';
import * as props from './props';
import { DEFAULT_LOOKS, type CharacterId } from '../game/characters';
import type { SceneId } from '../game/events';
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
  /** Parçaların döndüğü eklem; verilirse `pos` bu eklemin yeridir. */
  pivot?: Vec3;
  /** Yerdeki yarı saydam gölge lekesi. */
  blob?: boolean;
}

export interface Camera {
  left?: number;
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

export interface Layer {
  key: string;
  rigs: Rig[];
  /** Yalnızca bu parçayı aydınlatan ek ışıklar (evin kendi pencereleri). */
  lights?: Light[];
}

export interface Scenery {
  key: string;
  rigs: Rig[];
  look: Look;
  glows: Glow[];
  /** Ayrı ayrı hazırlanıp saklanan parçalar; yoksa `rigs` tek parçadır. */
  layers?: Layer[];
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
export function view({ target, width, height, center, yaw, pitch, left=0 }: Camera, w: number, h: number, inset: number) {
  // Panelin solunda kalan alana hem enine hem boyuna sığdır.
  const zoom = Math.min(Math.max(1,w - inset - left) / width, h / height);
  // Kamerayı ekranda sağa (panel payı) ve yukarı kaydır.
  const side = (inset-left) / 2 / zoom, flat = Math.cos(pitch);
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

// ---- Yürüyen figür: gövde, kollar ve bacaklar ayrı parçalardır ----

/** Uzuvların açısı (radyan); eksi değer öne doğru kaldırır. */
export type Pose = Record<m.LimbName, number>;
const STILL: Pose = { legL: 0, legR: 0, armL: 0, armR: 0 };
/** Adım: bacaklar makas gibi, kollar ters yönde sallanır. */
const stride = (phase: number, amount = 1): Pose => {
  const a = (Math.sin(phase)*.66 + Math.sin(3*phase)*.04)*amount;
  const arm = Math.sin(phase-.14)*.54*amount;
  return { legL:a, legR:-a, armL:-arm-.045*amount, armR:arm-.045*amount };
};
/** Adımın ortasında beden hafifçe yükselir. */
const bob = (phase: number, amount = 1) => (1+Math.cos(phase*2)) * 0.026 * amount;

function figure(key: string, f: m.Figure, pos: Vec3, rotY: number, pose: Pose = STILL, extra: Partial<Rig> = {}): Rig[] {
  const k = extra.scale ?? 1, c = Math.cos(rotY), sn = Math.sin(rotY);
  return [
    rig(key, f.body, pos, { ...extra, rotY }),
    ...f.limbs.map(({ name, pivot, parts }) => { const [x,y,z]=pivot; return rig(`${key}:${name}`, parts,
      [pos[0] + (x * c + z * sn) * k, pos[1] + y * k, pos[2] + (z * c - x * sn) * k], { ...extra, rotY, tilt: pose[name], pivot }); }),
  ];
}
/** Kol `angle` kadar kaldırılınca elin dünyadaki yeri. */
function handAt(pos: Vec3, rotY: number, side: -1 | 1, angle: number, k = 1): Vec3 {
  const x = side * (0.29 + 0.1 * Math.max(0.3, Math.cos(angle))), y = 1.15 - 0.47 * Math.cos(angle), z = -0.47 * Math.sin(angle);
  return [pos[0] + (x * Math.cos(rotY) + z * Math.sin(rotY)) * k, pos[1] + y * k, pos[2] + (z * Math.cos(rotY) - x * Math.sin(rotY)) * k];
}

/** Yürüyenlerin ayağının altındaki yumuşak gölge: iç içe iki daire. */
const BLOB: Part[] = [m.cyl(0.46, 0.012, [0, 0, 0], '#000000', 16), m.cyl(0.3, 0.012, [0, 0.014, 0], '#000000', 14)];
const blob = (key: string, pos: Vec3, visible: boolean, scale = 1): Rig => rig(`blob-${key}`, BLOB, [pos[0], 0.075, pos[2]], { blob: true, visible, scale });

// ---- Köyün canlılığı: kıvılcımlar, ateşböcekleri, kelebekler ----

const ember: Part[] = [m.box([0.07, 0.07, 0.07], [0, 0, 0], '#ffb13a', [0.6, 0.6, 0], true)];
const tongue: Part[] = [m.cone(0.17, 0.62, [0, 0.3, 0], '#ff7a1e', 5, undefined, true), m.cone(0.1, 0.42, [0, 0.24, 0.06], '#ffd23a', 5, undefined, true)];
const firefly: Part[] = [m.ball(0.055, [0, 0, 0], '#e6ff7a', 5, true)];
const wings = (color: string, lift: number): Part[] => [-1, 1].map((k) =>
  m.quad([[0, 0, 0.03], [k * 0.19, lift, 0.11], [k * 0.15, lift * 0.8, -0.09], [0, 0, -0.04]], color, true));
const BUTTERFLIES = ['#ffd23a', '#ff6f91', '#8fd0ff', '#ffffff', '#c59bff', '#ff9a3a'].map((c) => [wings(c, 0.14), wings(c, -0.02)]);
/** Rastgele görünen ama her karede aynı kalan 0..1 sayısı. */
const seed = (i: number, k: number) => { const v = Math.sin(i * 91.7 + k * 47.3) * 9631.7; return v - Math.floor(v); };

const wing = (up: boolean, color: string): Part[] => [
  m.ball(0.07, [0, 0, 0], color, 5), m.ball(0.04, [0, 0.01, 0.07], color, 4),
  m.box([0.32, 0.025, 0.13], [-0.18, up ? 0.09 : -0.05, 0], color, [0, 0, up ? 0.7 : -0.5]), m.box([0.32, 0.025, 0.13], [0.18, up ? 0.09 : -0.05, 0], color, [0, 0, up ? -0.7 : 0.5]),
];
const BIRD = { up: wing(true, '#3c3540'), down: wing(false, '#3c3540') };
const BAT = { up: wing(true, '#17121f'), down: wing(false, '#17121f') };
const LEAFBIT: Part[] = [m.box([0.12, 0.015, 0.09], [0, 0, 0], '#d98a2a'), m.box([0.1, 0.015, 0.07], [0.02, 0.005, 0.03], '#b8672a')];

function life(night: boolean, t: number): Rig[] {
  const out: Rig[] = [];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5;
    out.push(rig(`tongue${i}`, tongue, [PLAZA[0] + Math.sin(a) * 0.19, 0.12, PLAZA[2] + Math.cos(a) * 0.19],
      { rotY: t * 2 + i, scale: 0.8 + Math.sin(t * (11 + i * 3) + i * 2) * 0.22 + Math.sin(t * 23 + i) * 0.08 }));
  }
  for (let i = 0; i < 6; i++) {
    const k = (t * (0.32 + seed(i, 1) * 0.3) + seed(i, 2)) % 1;
    const a = seed(i, 3) * 6.28 + Math.sin(t * 2 + i) * 0.5;
    const d = 0.15 + k * (0.3 + seed(i, 4) * 0.55);
    out.push(rig(`ember${i}`, ember, [PLAZA[0] + Math.sin(a) * d, 0.6 + k * 2.7, PLAZA[2] + Math.cos(a) * d], { rotY: t * 5 + i, scale: 1.2 * (1 - k) }));
  }
  const grown = smooth(t / 1.5);
  for (let i = 0; i < 9; i++) {
    const u = (seed(i, 5) - 0.5) * 17, v = (seed(i, 6) - 0.5) * 14;
    const pos = at(u + Math.sin(t * 0.5 + i) * 0.7, v + Math.cos(t * 0.4 + i * 2) * 0.6, 0.55 + seed(i, 7) * 1.2 + Math.sin(t * 1.3 + i) * 0.25);
    // Yanıp söner.
    out.push(rig(`fly${i}`, firefly, pos, { visible: night, scale: grown * Math.max(0, Math.sin(t * (1.1 + seed(i, 8)) + i * 3)) * 1.3 }));
  }
  BUTTERFLIES.forEach(([up, down], i) => {
    const [u, v] = [[-4.5, 3.2], [4.5, 2.8], [-1.6, -7.4], [1.5, -7.8], [6.6, -1.4], [-7, -1.2]][i];
    const where = (s: number): Vec3 => at(u + Math.sin(s * 0.9 + i) * 1.1 + Math.sin(s * 2.3) * 0.3, v + Math.cos(s * 0.7 + i * 2) * 0.9,
      0.75 + Math.sin(s * 2.1 + i) * 0.3);
    const pos = where(t), next = where(t + 0.1);
    const open = Math.sin(t * 15 + i * 2) > 0;
    const rotY = Math.atan2(next[0] - pos[0], next[2] - pos[2]);
    out.push(rig(`flutterA${i}`, up, pos, { rotY, visible: !night && open }), rig(`flutterB${i}`, down, pos, { rotY, visible: !night && !open }));
  });
  // Gündüz: uzaktan geçen kuşlar ve süzülen yapraklar. Gece: yarasalar.
  for (let i = 0; i < 4; i++) {
    const k = (t * (0.035 + seed(i, 21) * 0.02) + seed(i, 22)) % 1;
    const u = -17 + k * 34, v = (seed(i, 23) - 0.5) * 14 + Math.sin(k * 6 + i) * 1.2;
    const pos = at(u, v, 5 + seed(i, 24) * 2 + Math.sin(t * 1.4 + i) * 0.2);
    const flap = Math.sin(t * (night ? 14 : 9) + i * 2) > 0;
    const rotY = Math.atan2(1, -1) + Math.PI / 2;
    const kind = night ? BAT : BIRD;
    out.push(rig(`wingA${i}`, kind.up, pos, { rotY, visible: flap }), rig(`wingB${i}`, kind.down, pos, { rotY, visible: !flap }));
  }
  for (let i = 0; i < 7; i++) {
    const k = (t * (0.09 + seed(i, 31) * 0.05) + seed(i, 32)) % 1;
    const u = (seed(i, 33) - 0.5) * 18 + Math.sin(k * 9 + i) * 0.8, v = (seed(i, 34) - 0.5) * 13 + Math.cos(k * 7 + i) * 0.5;
    out.push(rig(`leaf${i}`, LEAFBIT, at(u, v, 4.2 - k * 4.1), { visible: !night, rotY: t * 2 + i, tilt: Math.sin(t * 3 + i) * 0.8 }));
  }
  return out;
}

// ---- Köy ----

export interface VillageInput {
  left?: number;
  lift?:number;
  day?:number;
  abandoned?:Record<string,number>;
  backdrop?: boolean;
  players: { id: string; character: CharacterId; alive: boolean; ruined?: boolean }[];
  you: string;
  night: boolean;
  selected: string | null;
  /** Akşam eve / sabah meydana yürüyüş oynasın mı; yalnızca aşama yeni başladığında. */
  commute?: boolean;
  /** Bu sabah bombayla yıkılacak evlerin sahipleri; sırayla (BLAST_GAP aralıkla) patlar. */
  blasts?: string[];
  /** Son gecenin kurbanları: gündüz meydanda yığılıp kalır, gece olurken kaybolur. */
  fallen?: string[];
  /** Hayaletlerin söndürdüğü fenerler (LAMPS sırası). */
  lampsOff?: number[];
}

/** Yerleşim ekrana göre verilir: u sağa, v yukarı (uzağa). */
const at = (u: number, v: number, y = 0): Vec3 => [(u - v) * Math.SQRT1_2, y, (-u - v) * Math.SQRT1_2];
const toUV = (x: number, z: number) => [(x - z) * Math.SQRT1_2, (-x - z) * Math.SQRT1_2];

/** Yuvarlak köy düzeni (yatay ekran). */
const RU = 10.9, RV = 9.9;
/** Süs ve fenerlerin yeri halkayla birlikte açılır. */
const SPREAD = 1.25;
const PLAZA: Vec3 = at(0, -2.4);
/** Gündüz toplanma çemberi (ekran yönüyle): herkes bu çemberde kendi evinin yönünde durur. */
const RING_U = 3.7, RING_V = 3.15;
const HALL: Vec3 = at(0, 2.6);
const HALL_TURN = Math.PI / 4; // ön yüzü ekrana baksın


/**
 * Köyde her zaman 12 arsa vardır; oyuncular sırayla karşılıklı arsalara yerleşir. Böylece biri
 * katılınca kimsenin evi yer değiştirmez ve yalnızca yeni ev hazırlanır.
 */
const LOTS = 12;
const SEATS = [0, 6, 3, 9, 1, 7, 4, 10, 2, 8, 5, 11];
const angle = (k: number) => (k / LOTS) * Math.PI * 2 + Math.PI / LOTS;

export function gatherSpot(k: number): Vec3 {
  if (k===0 || k===11) return at(k===0 ? 1.04 : -1.04, -.48);
  if (k===1 || k===10) return at(k===1 ? 2.65 : -2.65, -.91);
  const fire = toUV(PLAZA[0], PLAZA[2]);
  return at(fire[0] + Math.sin(angle(k)) * RING_U, fire[1] + Math.cos(angle(k)) * RING_V);
}

function lot(k: number) {
  const a = angle(k);
  const u = Math.sin(a) * RU, v = Math.cos(a) * RV;
  // Üstteki ve yandaki evler merkeze döner (ön yüzü görünsün diye en çok 72°);
  // alttakiler merkeze dönseydi arkaları görünürdü, onlar kameraya yarım döner.
  const toCentre = Math.atan2(-u, v); // 0 = ekranın altı, + = sağ
  // Yan ve alt evler de çembere bakar; tam arkası dönük kalmasın diye en çok 1,45 rad.
  const abs = Math.abs(toCentre);
  const turned = abs <= 2 ? Math.max(-1.26, Math.min(1.26, toCentre)) * (abs > 1.5 ? 1 + (abs - 1.5) * 0.46 : 1)
    : Math.sign(toCentre) * Math.max(0.95, 1.45 - (abs - 2) * 0.45);
  const rotY = Math.PI / 4 + turned;
  const face: Vec3 = [Math.sin(rotY), 0, Math.cos(rotY)];
  const home = at(u, v);
  const door: Vec3 = [home[0] + face[0] * 1.9, 0, home[2] + face[2] * 1.9];
  return { home, rotY, door };
}

const COMMUTE = 3;

/** Meclis binasının zemindeki izi (ekran yönünde, kenarlardan pay bırakılmış). */
const HALL_UV = toUV(HALL[0], HALL[2]);
const HALL_BOX = { u0: HALL_UV[0] - 2.9, u1: HALL_UV[0] + 2.9, v0: HALL_UV[1] - 2.2, v1: HALL_UV[1] + 2.3 };
// Üstteki iki kapıdan merdivenlerin önüne, meclisin iki yanından in.
function lane(door:Vec3,end:Vec3,side:number):Vec3[]{
  let pts=[door,at(3.34*side,5.48),at(3.39*side,4.54),at(3.39*side,.39),at(3.17*side,-.41),end];
  for(let pass=0;pass<2;pass++){
    const out=[door];
    for(let j=1;j<pts.length;j++)out.push(mix(pts[j-1],pts[j],.25),mix(pts[j-1],pts[j],.75));
    pts=[...out,end];
  }
  return pts;
}
const lanes=Array.from({length:LOTS},(_,k)=>{
  const door=lot(k).door, end=gatherSpot(k);
  return k===0 || k===11 ? lane(door,end,k===0?1:-1) : [door,end];
});
export function commutePath(k:number,night:boolean,u:number){
  const t=night?1-u:u;
  // Yan şeritteki oyuncular, üst sıraya geçiş önceliği verir.
  const walk=along(lanes[k],k===1 || k===10 ? t-.56*t*(1-t) : t);
  if(night)walk.rotY+=Math.PI;
  return walk;
}
function aroundHall(a:Vec3,b:Vec3):Vec3[]{
  const [au,av]=toUV(a[0],a[2]),[,bv]=toUV(b[0],b[2]);
  if(av<bv)return aroundHall(b,a).reverse();
  if(av>HALL_BOX.v1 && Math.abs(au)<3.5)return lane(a,b,au<0?-1:1);
  if(av>HALL_BOX.v0 && Math.abs(au)>HALL_BOX.u1 && bv<HALL_BOX.v0)
    return [a,at(Math.sign(au)*3.35,-.45),b];
  return [a,b];
}
/** Kırık çizgi üzerinde 0..1 konumu; yürüyüş yönü ile birlikte. */
function along(points: Vec3[], k: number): { pos: Vec3; rotY: number } {
  const len = points.slice(1).map((q, i) => Math.hypot(q[0] - points[i][0], q[2] - points[i][2]));
  const total = len.reduce((x, y) => x + y, 0) || 1;
  let left = clamp(k) * total;
  for (let i = 0; i < len.length; i++) {
    if (left <= len[i] || i === len.length - 1) {
      const f = len[i] ? Math.min(1, left / len[i]) : 1, a = points[i], b = points[i + 1];
      return { pos: mix(a, b, f), rotY: Math.atan2(b[0] - a[0], b[2] - a[2]) };
    }
    left -= len[i];
  }
  return { pos: points[points.length - 1], rotY: 0 };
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
const GRASS = [rgb('#64822a'), rgb('#7b942f')], DIRT = [rgb('#b6aea1'), rgb('#a79f92')], STONE_EDGE = rgb('#7d776c');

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

/** Yol ağı: bir noktanın en yakın yola uzaklığını verir (zemin boyanırken ve süsler yerleştirilirken kullanılır). */
let networkCache: ((p: Point) => number) | null = null;
function network(): (p: Point) => number {
  if (networkCache) return networkCache;
  const flat2 = (p: Vec3): Point => [p[0], p[2]];
  const doors = Array.from({ length: LOTS }, (_, i) => flat2(lot(i).door));
  const plaza = flat2(PLAZA);
  const roads: [Point, Point][] = [];
  doors.forEach((door, i) => {
    // Evden meydana hafif kıvrılan yol.
    const mid: Point = [(door[0] + plaza[0]) / 2 + (noise(i, 1) - 0.5) * 1.2, (door[1] + plaza[1]) / 2 + (noise(i, 2) - 0.5) * 1.2];
    if(i===0 || i===11){
      const path=[...lanes[i].map(flat2),plaza];
      for(let j=1;j<path.length;j++)roads.push([path[j-1],path[j]]);
    }else roads.push(...curve(door, door, mid, plaza), ...curve(door, mid, plaza, plaza));
    // Kapıdan kapıya yuvarlak halka.
    roads.push(...curve(doors[(i + LOTS - 1) % LOTS], door, doors[(i + 1) % LOTS], doors[(i + 2) % LOTS]));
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
  networkCache = roadAt;
  return roadAt;
}

/**
 * Zemin tek bir renk alanıdır: çimen, patikalar ve meydan köşe renkleriyle birbirine karışır,
 * hiçbir yerde karo kenarı görünmez. Köyün içi ince, dışı seyrek örülür.
 */
function ground(): Part[] {
  const plaza = [PLAZA[0], PLAZA[2]] as Point;
  const roadAt = network();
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
    color = blend(color, dirt, 1 - smooth((centre - 3.7) / 0.8));
    // Meydanda iç içe iki taş halka.
    for (const r of [1.25, 3.55]) color = blend(color, STONE_EDGE, (1 - smooth(Math.abs(centre - r) / 0.32)) * 0.7);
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
      const near = Math.min(roadAt(mid), Math.hypot(mid[0] - plaza[0], mid[1] - plaza[1]) - 3.6);
      const parts1 = near < 1.3 ? 5 : outward(u, v) > 1.45 ? 1 : 3;
      const w = S / parts1;
      for (let a = 0; a < parts1; a++) for (let b = 0; b < parts1; b++) cell(i * S + a * w, j * S + b * w, w);
    }
  }
  return m.textured(m.SURF.ground, parts);
}

/** Zemin ve orman kare parçalar halinde hazırlanır: ekran uzun süre donmaz. */
const CHUNK = 14;

function chunked<T>(items: T[], at2: (item: T) => Vec3): { id: string; items: T[] }[] {
  const cells = new Map<string, T[]>();
  for (const item of items) {
    const [x, , z] = at2(item);
    const id = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
    cells.get(id)?.push(item) ?? cells.set(id, [item]);
  }
  return [...cells].map(([id, list]) => ({ id, items: list }));
}

let floors: Rig[] | null = null;
const groundRigs = () => (floors ??= chunked(ground(), (p) => p.points![0]).map((c) => flat(`ground${c.id}`, c.items)));
let woods: Rig[] | null = null;

/** Köyün kenarındaki yapılar: [model, u, v, rotY, ormanda açılan boşluk yarıçapı]. u, v ormanla aynı ölçektedir. */
const LANDMARKS: [() => Part[], number, number, number, number, number][] = [
  [props.windmill, -11.7, 7.7, -0.62, 3.0, 0.9],
  [props.pond, 11.4, -6.9, 0, 2.6, 0.8],
  [props.bellTower, 11.6, 7.7, 0.7, 2.0, 0.8],
];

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
      if (LANDMARKS.some(([, lu, lv, , r]) => Math.hypot(u - lu, v - lv) < r)) continue;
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
/** Kuyu ve tezgâh biraz geri çekilir; her süs yolun, meydanın ve evlerin dışında kalacak şekilde kaydırılır. */
const CLEAR = new Map<() => Part[], number>([[m.well, 1.5], [m.stall, 1.7], [m.flowerPatch, 1.0], [m.bush, 0.8], [m.cart, 1.2], [m.hay, 0.8]]);
const PUSHED = new Set<() => Part[]>([m.well, m.stall]);
function placeDecor(model: () => Part[], home: Vec3): Vec3 {
  const road = network();
  const clear = CLEAR.get(model) ?? 0.6;
  let [x, z] = [home[0], home[2]];
  if (PUSHED.has(model)) {
    const d = Math.hypot(x - PLAZA[0], z - PLAZA[2]) || 1;
    x += ((x - PLAZA[0]) / d) * 0.7; z += ((z - PLAZA[2]) / d) * 0.7;
  }
  const free = (px: number, pz: number) => road([px, pz]) >= clear && Math.hypot(px - PLAZA[0], pz - PLAZA[2]) > 3.6 + clear
    && Array.from({ length: LOTS }, (_, k) => lot(k).home).every((h) => Math.hypot(px - h[0], pz - h[2]) > 2.1)
    && Math.hypot(px - HALL[0], pz - HALL[2]) > 3.4;
  if (free(x, z)) return [x, 0, z];
  for (let r = 0.25; r <= 3; r += 0.25) {
    for (let k = 0; k < 16; k++) {
      const a = k * 0.3927, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (free(px, pz)) return [px, 0, pz];
    }
  }
  return [x, 0, z];
}
const LAMPS: [number, number][] = [[-3.6, -0.6], [3.6, -4.4], [-3.6, -4.4], [3.6, -0.6], [0, -7.2], [-5.6, 3.2], [5.6, 3.2]];
if (LAMPS.length !== LAMP_COUNT) throw new Error('lamp count');

/** Evin kendi koordinatındaki ışık veren noktalar: [x, y, z, yarıçap, parıltı]. */
const HOUSE_GLOWS: [number, number, number, number, number][] = [
  [0.55, 1.0, 1.15, 3.1, 0.75], [-0.22, 0.95, 1.55, 2.6, 0.45], [1.3, 1.0, 0.05, 2.3, 0.65], [-1.3, 1.0, 0.05, 2.3, 0.5], [-0.22, 2.0, 1.45, 1.4, 0.55],
];
const WARM: Vec3 = [1.25, 0.72, 0.26];

const sceneryCache = new Map<string, Scenery>();

/** Oyuncu olmayan arsada küçük bir bahçe durur. */
function garden(k: number): Rig[] {
  const s = lot(k);
  const side = (x: number, z: number): Vec3 => [
    s.home[0] + x * Math.cos(s.rotY) + z * Math.sin(s.rotY), 0, s.home[2] - x * Math.sin(s.rotY) + z * Math.cos(s.rotY),
  ];
  return [
    rig(`g${k}a`, m.fence(), side(0, -0.9), { rotY: s.rotY }),
    rig(`g${k}b`, m.bush(), side(-1, 0), { scale: 1.3 }),
    rig(`g${k}c`, m.flowerPatch(), side(0.4, 0.3), { scale: 1.4 }),
    rig(`g${k}d`, k % 3 === 0 ? m.hay() : k % 3 === 1 ? m.stump() : m.rock(), side(0.9, -0.2)),
    rig(`g${k}e`, m.flowerPatch(), side(-0.5, 0.9)),
  ];
}

/** Oyunculara göre değişmeyen her şey: zemin hariç süs, orman, meclis ve fenerler. Bir kez kurulur. */
function shared(isDark: boolean) {
  const p = m.palette(isDark);
  const lights: Light[] = [];
  const glows: Glow[] = [];
  const glow = (pos: Vec3, radius: number, strength: number, color = '#ff9a2e') => {
    if (p.dark) glows.push({ pos, radius, color, strength: strength * 0.6 });
  };
  const rigs: Rig[] = [flat('firering', m.fireRing(), PLAZA), ...(woods ??= forest())];
  DECOR.forEach(([model, u, v, rotY = 0], i) => rigs.push(rig(`d${i}`, model(), placeDecor(model, at(u * SPREAD, v * SPREAD)), { rotY })));
  const lampGlows: Glow[][] = [];
  for (const [model, u, v, rotY, , scale] of LANDMARKS) rigs.push(rig(`landmark-${model === props.windmill ? 'mill' : model === props.pond ? 'pond' : 'tower'}`, model(), at(u, v), { rotY, scale }));
  LAMPS.forEach(([u, v], i) => {
    const pos = at(u * SPREAD, v * SPREAD);
    rigs.push(rig(`lamp${i}`, m.lamp(p), pos));
    lights.push({ pos: [pos[0], 1.6, pos[2]], radius: 3, color: WARM });
    // Fenerlerin ışığı ayrı tutulur: hayalet söndürünce yalnızca o kapanır.
    lampGlows.push(p.dark ? [{ pos: [pos[0] + 0.2, 1.7, pos[2] + 0.2], radius: 0.9, color: '#ff9a2e', strength: 0.7 * 0.6 }] : []);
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

  const layers: Layer[] = [
    ...groundRigs().map((f) => ({ key: f.key, rigs: [f] })),
    ...chunked(rigs, (r) => r.pos).map((c) => ({ key: `static:${c.id}`, rigs: c.items })),
  ];
  return { p, lights, glows, lampGlows, rigs: [...groundRigs(), ...rigs], layers };
}

const sharedCache = new Map<boolean, ReturnType<typeof shared>>();

function scenery(input: { players: VillageInput['players']; isDark: boolean; lampsOff?: number[] }): Scenery {
  const off = new Set(input.lampsOff ?? []);
  // Kıyafet köyün değişmeyen kısmını etkilemez.
  const key = `village:${input.isDark}:${[...off].sort().join('.')}:` + input.players.map((x) => (x.ruined ? (x.alive ? 'r' : 'x') : x.alive ? '1' : '0')).join('');
  const cached = sceneryCache.get(key);
  if (cached) return cached;

  let base = sharedCache.get(input.isDark);
  if (!base) sharedCache.set(input.isDark, (base = shared(input.isDark)));
  const { p } = base;
  const rigs: Rig[] = [...base.rigs];
  const layers: Layer[] = [...base.layers];
  const glows: Glow[] = [...base.glows, ...base.lampGlows.flatMap((g, i) => (off.has(i) ? [] : g))];

  for (let k = 0; k < LOTS; k++) {
    const i = SEATS.indexOf(k);
    const pl = input.players[i];
    if (!pl) {
      const g = garden(k);
      rigs.push(...g);
      layers.push({ key: `garden:${k}`, rigs: g });
      continue;
    }
    const s = lot(k);
    const state = pl.ruined ? 'ruin' : pl.alive ? 'alive' : 'dead';
    const own = [rig(`house-${pl.id}`, m.house(p, k, state), s.home, { rotY: s.rotY, scale: 0.94 })];
    if (!pl.alive) own.push(rig(`grave-${pl.id}`, m.grave(), s.door, { rotY: s.rotY }));
    rigs.push(...own);
    const lights: Light[] = [];
    const c = Math.cos(s.rotY), si = Math.sin(s.rotY);
    // Ölünün evinde ışık yanmaz.
    if (pl.alive && !pl.ruined) {
      for (const [x, y, z, r, strength] of HOUSE_GLOWS) {
        const pos: Vec3 = [s.home[0] + (x * c + z * si) * 0.94, y * 0.96, s.home[2] + (-x * si + z * c) * 0.94];
        lights.push({ pos, radius: r, color: WARM });
        if (p.dark) glows.push({ pos, radius: 0.8, color: '#ffb34f', strength: strength * 0.72 });
      }
      // Kapının önüne vuran sıcak ışık.
      if (p.dark) glows.push({ pos: [s.door[0], 0.3, s.door[2]], radius: 1.9, color: '#ff8a26', strength: 0.2 });
    }
    layers.push({ key: `house:${k}:${state}:${pl.alive}`, rigs: own, lights });
  }

  // Köyün çevresinde mor sis bulutları.
  if (p.dark) {
    // Ekranın köşe ve kenarlarında, ağaçların üstünde süzülen mor bulutlar.
    for (const [u, v, r] of [[-15, 9, 5], [-11, 12, 3.6], [15, 9.5, 4.8], [9, 13, 3.4], [-17, -1, 4], [18, 0, 4.2], [-14, -10, 4.6], [15, -10, 4.6]]) {
      const pos = at(u * 1.2, v * 1.2, 3.2);
      glows.push({ pos, radius: r, color: '#8a4596', strength: 0.36 });
      glows.push({ pos: [pos[0] + 1.3, 2.6, pos[2] - 0.9], radius: r * 0.62, color: '#9a4f8c', strength: 0.26 });
    }
    // Ay ışığı: köşelerden süzülen soluk mavi hâleler.
    for (const [u, v, r] of [[-7, 6, 6], [8, 5, 5.4], [0, 8, 6.5]]) glows.push({ pos: at(u * 1.2, v * 1.2, 4.6), radius: r, color: '#6f86c8', strength: 0.12 });
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, e = 2.05 + noise(i, 3) * 0.6;
      const pos = at(Math.sin(a) * (RU + 1.9) * e * 0.8, Math.cos(a) * (RV + 2.2) * e, 0.5 + noise(i, 7) * 2);
      glows.push({ pos, radius: 2.6 + noise(i, 9) * 2.4, color: '#7a3d86', strength: 0.34 });
    }
  }

  const result: Scenery = {
    key, rigs, glows, layers,
    look: {
      dark: p.dark, lights: base.lights,
      fog: { color: p.sky, amount: (x, z) => { const [u, v] = toUV(x, z); return clamp((outward(u, v) - 1.45) / 1.1) * (p.dark ? 0.82 : 0.55); } },
    },
  };
  if (sceneryCache.size >= 6) sceneryCache.clear();
  sceneryCache.set(key, result);
  return result;
}

const LAMP_CAP: Part[] = [m.box([0.31, 0.34, 0.31], [0, 0, 0], '#24232b')];
const MARK: Part[] = [m.cone(0.3, 0.6, [0, 0, 0], '#ff3b55', 4, [Math.PI, 0, 0], true)];
/** Kendi evinin çevresindeki ince, soluk altın halka. */
const HOME_RING: Part[] = Array.from({ length: 44 }, (_, i) =>
  m.ball(0.045, [Math.sin((i / 44) * Math.PI * 2) * 1.8, 0, Math.cos((i / 44) * Math.PI * 2) * 1.8], '#d9b266', 5, true));
const ME: Part[] = [m.cone(0.16, 0.3, [0, 0, 0], '#ffffff', 4, [Math.PI, 0, 0], true)];
const puff = (tone: string): Part[] => [
  m.ball(0.34, [0, 0, 0], tone, 8), m.ball(0.24, [0.28, -0.06, 0.05], tone, 8), m.ball(0.2, [-0.26, -0.1, -0.04], tone, 8),
].map((part) => ({ ...part, glow: true }));
const bramble: Part[] = Array.from({length:7},(_,i)=>m.cone(.085,.34+.08*(i%3),[i*.19-.57,.13,Math.sin(i)*.1],i%2?'#7c7536':'#5c672c',4,[0,0,Math.sin(i)*.47]));
const PUFF = { dark: puff('#8b7478'), light: puff('#d9cbc4') };

/** Sabah patlamaları: ilki BLAST_START sn'de, sonrakiler BLAST_GAP sn arayla. */
export const BLAST_START = 1.2, BLAST_GAP = 1.5;
const boomFlash: Part[] = [m.ball(1.5, [0, 0, 0], '#fff2b8', 9, true), m.ball(1.0, [0, 0.1, 0], '#ffffff', 8, true)];
const boomFire: Part[] = [m.cone(0.45, 1.3, [0, 0, 0], '#ff8a2a', 6, undefined, true), m.cone(0.3, 0.9, [0, 0.1, 0], '#ffd24a', 5, undefined, true)];
const boomPlank: Part[] = [m.box([0.8, 0.1, 0.16], [0, 0, 0], '#3a251b'), m.box([0.3, 0.1, 0.1], [0.3, 0.05, 0], '#2b1b14')];

/** Bir evin patlaması: parlama, fırlayan alevler ve tahtalar, ardından yükselen duman. */
function boom(key: string, at: Vec3, u: number): Rig[] {
  const out: Rig[] = [];
  const on = u >= 0 && u < 3.2;
  const home: Vec3 = [at[0], 1.1, at[2]];
  out.push(rig(`${key}-flash`, boomFlash, home, { visible: on && u < 0.32, scale: (0.25 + Math.min(1, u / 0.14) * 0.75) * (1 - Math.max(0, u - 0.14) / 0.3) }));
  for (let j = 0; j < 8; j++) {
    const a = j * 0.785 + 0.3, r = 0.3 + Math.min(1, u / 0.7) * (1.2 + (j % 3) * 0.45);
    out.push(rig(`${key}-fire${j}`, boomFire, [at[0] + Math.sin(a) * r, 0.5 + Math.min(1, u / 0.5) * (1.4 + (j % 2)) - Math.max(0, u - 0.5) * 0.9, at[2] + Math.cos(a) * r],
      { visible: on && u < 1.6, scale: Math.max(0.05, 1.1 - u * 0.65) }));
  }
  for (let j = 0; j < 7; j++) {
    const a = j * 0.9 + 1.1, v = 2.6 + (j % 3) * 1.2, d = (1.8 + (j % 2)) * u;
    out.push(rig(`${key}-d${j}`, boomPlank, [at[0] + Math.sin(a) * d, Math.max(0.1, 1.1 + v * u - 4.9 * u * u), at[2] + Math.cos(a) * d],
      { visible: on && u < 1.7, rotY: a + u * 6, tilt: u * 7 }));
  }
  for (let j = 0; j < 5; j++) {
    const k = clamp((u - 0.25 - j * 0.12) / 2.4);
    out.push(rig(`${key}-smoke${j}`, PUFF.dark, [at[0] + Math.sin(j * 2.1) * 0.7 * k, 1.2 + k * 3.4, at[2] + Math.cos(j * 2.1) * 0.7 * k],
      { visible: on && k > 0 && k < 1, scale: Math.sin(k * Math.PI) * 1.8, night: PUFF.dark }));
  }
  return out;
}

export function villageFrame(input: VillageInput, t: number): Frame {
  const rigs: Rig[] = [rig('flames', m.flames, PLAZA, { rotY: t * 1.7, scale: 1 + Math.sin(t * 9) * 0.08 })];
  const labels: Frame['labels'] = [];
  rigs.push(...life(input.night, t));

  // Meclis bacalarından yükselen duman
  [-1.5, 1.5].forEach((x, c) => {
    const bx = HALL[0] + x * Math.cos(HALL_TURN) - 0.75 * Math.sin(HALL_TURN);
    const bz = HALL[2] - x * Math.sin(HALL_TURN) - 0.75 * Math.cos(HALL_TURN);
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.16 + i / 4 + c * 0.13) % 1;
      rigs.push(rig(`smoke${c}${i}`, PUFF.light, [bx + k*k*(.75+.3*Math.sin(t*.57)) + Math.sin(k*5+i+c)*.18*k, 4.4 + k*(2.1+.4*k), bz + Math.cos(k*4+i)*.18*k], { scale: Math.sin(k * Math.PI) * 0.85, night: PUFF.dark }));
    }
  });

  (input.blasts ?? []).forEach((id, n) => {
    const idx = input.players.findIndex((p) => p.id === id);
    if (idx >= 0) rigs.push(...boom(`boom${n}`, lot(SEATS[idx]).home, t - BLAST_START - n * BLAST_GAP));
  });

  if (!input.backdrop) input.players.forEach((pl, i) => {
    const s = lot(SEATS[i]);
    const mine = pl.id === input.you;
    if(!pl.alive && !pl.ruined){
      const days=Math.max(0,(input.day??0)-(input.abandoned?.[pl.id]??input.day??0));
      rigs.push(rig('weeds-'+i,bramble,s.door,{rotY:s.rotY,scale:.36+Math.min(3,days)*.31}));
    }
    // Gündüz herkes meydanda, çemberin kendi evine bakan yerinde; gece yalnızca sen dışarıdasın.
    const gather = gatherSpot(SEATS[i]);
    let pos = input.night ? s.door : gather;
    let rotY = input.night ? s.rotY : Math.atan2(PLAZA[0] - gather[0], PLAZA[2] - gather[2]);
    const commuting = (input.commute ?? true) && t < COMMUTE;
    // Dururken kollar hafifçe salınır.
    let pose: Pose = { legL: 0, legR: 0, armL: Math.sin(t * 1.4 + i) * 0.07, armR: -Math.sin(t * 1.4 + i) * 0.07 };
    if (commuting) {
      const k = smooth(t / COMMUTE);
      const walk = commutePath(SEATS[i],input.night,k);
      pos = [...walk.pos] as Vec3;
      // Yola çıkarken ve varırken adımlar kısalır.
      const gait = Math.min(1, Math.sin(Math.PI * (t / COMMUTE)) * 2.5);
      const seat=SEATS[i];
      const phase=k*Math.PI*(seat===0||seat===11?12:8)+i;
      pose=stride(phase,gait);
      pos[1]=bob(phase,gait);
      const ahead=commutePath(seat,input.night,clamp(k+.035));
      const behind=commutePath(seat,input.night,clamp(k-.035));
      rotY=Math.atan2(ahead.pos[0]-behind.pos[0],ahead.pos[2]-behind.pos[2]);
    }
    if (!commuting) {
      rotY += .12*Math.sin(t*.87+i*3)*Math.sin(t*.31+i);
      pos = [pos[0],pos[1]+.009*(1+Math.sin(t*2.15+i)),pos[2]];
    }
    // Son gecenin kurbanı: meydana herkesle yürür, orada sendeleyip yığılır; gece olurken gövdesi yavaşça yok olur.
    if (input.fallen?.includes(pl.id)) {
      const walkEnd = (input.commute ?? true) ? COMMUTE : 0;
      const sway = input.night ? 0 : clamp((t - walkEnd - 0.2) / 0.6), fall = input.night ? 1 : (input.commute ?? true) ? clamp((t - walkEnd - 0.8) / 0.7) : 1;
      const fade = !input.night ? 0 : (input.commute ?? true) ? smooth(t / COMMUTE) : 1;
      const down = fall * fall;
      const lying = rig(`fallen-${pl.id}`, m.character(pl.character), [gather[0], 0.04 + (1 - fade) * 0.1 * down - fade * 0.45, gather[2]], {
        rotY: Math.atan2(PLAZA[0] - gather[0], PLAZA[2] - gather[2]) + sway * Math.sin(t * 9) * 0.12 * (1 - fall),
        tilt: -down * 1.5, scale: Math.max(0.001, 1 - fade * 0.9), visible: (fall > 0 || input.night) && fade < 0.98,
      });
      const standing = !input.night && fall <= 0;
      rigs.push(...figure(`player-${pl.id}`, m.figure(pl.character), standing ? pos : gather, standing ? rotY : 0, standing ? pose : STILL, { visible: standing }), blob(`player-${pl.id}`, pos, standing), lying);
      rigs.push(rig(`mark-${pl.id}`, MARK, [s.home[0], 5, s.home[2]], { visible: false }));
      rigs.push(rig(`me-${pl.id}`, ME, [pos[0], 2.35, pos[2]], { visible: false }));
      labels.push({ id: pl.id, pos: [s.home[0], 3.55, s.home[2]], body: [s.home[0], 1.3, s.home[2]] });
      return;
    }
    // Gece herkes evinde; sen yalnızca bir eve gidip gelirken görünürsün.
    const visible = pl.alive && (!input.night || commuting);
    rigs.push(...figure(`player-${pl.id}`, m.figure(pl.character), pos, rotY, pose, { visible }), blob(`player-${pl.id}`, pos, visible));
    rigs.push(rig(`mark-${pl.id}`, MARK, [s.home[0], 5 + Math.sin(t * 4) * 0.15, s.home[2]], { visible: input.selected === pl.id, rotY: t * 2 }));
    rigs.push(rig(`me-${pl.id}`, ME, [pos[0], 2.35 + Math.sin(t * 3) * 0.08, pos[2]], { visible: mine && visible }));
    if (mine && pl.alive) {
      rigs.push(rig('myhome', HOME_RING, [s.home[0], 0.06, s.home[2]]));
    }
    labels.push({ id: pl.id, pos: [s.home[0], 3.55, s.home[2]], body: [s.home[0], 1.3, s.home[2]] });
  });

  // Yel değirmeninin kanatları yavaşça döner.
  {
    const [, u, v, rotY, , size] = LANDMARKS[0];
    const base = at(u, v);
    const [hx, hy] = props.WINDMILL_HUB;
    rigs.push(rig('mill-blades', props.WINDMILL_BLADES, [base[0] + hx * size * Math.cos(rotY), hy * size, base[2] - hx * size * Math.sin(rotY)], { rotY, tilt: -t * 0.35, scale: 0.8 * size }));
  }
  // Hayaletin söndürdüğü fener: camın üstüne kara bir başlık oturur.
  for (const i of input.lampsOff ?? []) {
    const [u, v] = LAMPS[i] ?? [0, 0];
    const pos = at(u * SPREAD, v * SPREAD);
    rigs.push(rig(`lampoff${i}`, LAMP_CAP, [pos[0], 1.66, pos[2]]));
  }
  return { scenery: scenery({ players: input.players, isDark: false, lampsOff: input.lampsOff }), night: scenery({ players: input.players, isDark: true, lampsOff: input.lampsOff }), rigs, labels, camera: { left:input.left, target: [0, 0, 0], width: 26+1.3*(input.lift??0), height: 16.8+.8*(input.lift??0), center: 1, yaw: Math.PI / 4, pitch: 0.66+.11*(input.lift??0) } };
}

// ---- Özelleştirme: kendi karakterine yakından bak ----

export function wardrobeFrame(input: VillageInput, look: CharacterId, t: number): Frame {
  const frame = villageFrame({...input,backdrop:true}, t);
  // Ateşin önünde, kameraya dönük durur; köydeki küçük figürler ve işaretler gizlenir.
  const spot: Vec3 = [PLAZA[0] + 2.5, 0, PLAZA[2] + 1.15];
  const rigs = frame.rigs;
  // Gece de renkler olduğu gibi görünsün.
  rigs.push(rig('wardrobe', m.character(look), spot, { rotY: Math.PI / 4 + Math.sin(t * 0.7) * 0.7, night: m.lit(look) }));
  rigs.push(blob('wardrobe', spot, true));
  return { ...frame, rigs, labels: [], camera: { target: [spot[0], 1.1, spot[2]], width: 3.4, height: 3, center: 0, yaw: Math.PI / 4, pitch: 0.42 } };
}

/** Katmanların hazırlanırken alacağı girdiler; telefondaki ve derlemedeki hazırlık aynısını kullanır. */
export function layerInputs(frame: Frame): { key: string; rigs: Rig[]; look: Look; night?: { rigs: Rig[]; look: Look } }[] {
  const { scenery, night } = frame;
  const layers = scenery.layers ?? [{ key: scenery.key, rigs: scenery.rigs }];
  const dark: Layer[] | null = night ? night.layers ?? [{ key: night.key, rigs: night.rigs }] : null;
  const lit = (look: Look, extra?: Light[]) => (extra ? { ...look, lights: [...(look.lights ?? []), ...extra] } : look);
  return layers.map((l: Layer, i: number) => ({
    key: night ? `dual:${l.key}` : l.key,
    rigs: l.rigs,
    look: lit(scenery.look, l.lights),
    night: night ? { rigs: dark![i].rigs, look: lit(night.look, dark![i].lights) } : undefined,
  }));
}

// ---- Ana menü arka planı ----

const MENU_PLAYERS = DEFAULT_LOOKS.slice(0, 10).map((character) => ({ id: character, character, alive: true }));

/** Menünün arkasındaki köy: köylüler ateşin çevresinde dolaşır, kamera usulca yaklaşıp uzaklaşır. */
export function menuFrame(t: number): Frame {
  const frame = villageFrame({ players: MENU_PLAYERS, you: '', night: false, selected: null, backdrop:true }, t);
  const rigs = frame.rigs;
  MENU_PLAYERS.forEach((p, i) => {
    const a = (i / MENU_PLAYERS.length) * Math.PI * 2 + t * 0.14;
    const pos: Vec3 = [PLAZA[0] + Math.sin(a) * 2.35, bob(t * 4 + i, 0.7), PLAZA[2] + Math.cos(a) * 2.35];
    // Yürüdüğü yöne bakar.
    rigs.push(...figure(`player-${p.id}`, m.figure(p.character), pos, a + Math.PI / 2, stride(t * 4 + i, 0.6)), blob(`player-${p.id}`, pos, true));
  });
  const drift = Math.sin(t*.16);
  const camera = { ...frame.camera, width: 25.6 + .45*drift, height: 16.4 + .29*drift,
    target: [.16*Math.sin(t*.12),0,.12*Math.cos(t*.12)] as Vec3 };
  return { ...frame, rigs, labels: [], camera };
}

// ---- Gece olayları: yalnızca evinin penceresinden görünür ----

const HOME: Vec3 = [0.5, 0, -0.55];
const OUTSIDE: Vec3 = [-2.6, 0, -0.55];
const NEAR: Vec3 = [-0.42, 0, -0.55];
const PLUS_GREEN = '#54ff86';
const BIG = 1.35;

const plus: Part[] = [m.box([0.34, 0.11, 0.1], [0, 0, 0], PLUS_GREEN, undefined, true), m.box([0.11, 0.34, 0.1], [0, 0, 0], PLUS_GREEN, undefined, true)];
const healRing: Part[] = [m.cyl(1.9, 0.05, [0, 0, 0], '#54ff86', 24, undefined, true)];
const bolt: Part[] = [m.box([0.6, 0.06, 0.06], [0, 0, 0], '#f4e2a8', undefined, true), m.cone(0.11, 0.22, [0.38, 0, 0], '#e8ecf5', 4, [0, 0, -Math.PI / 2])];
const shieldParts: Part[] = [m.cyl(0.55, 0.1, [0, 0, 0], '#7f9bd0', 6, [Math.PI / 2, 0, 0]), m.cyl(0.36, 0.12, [0, 0, 0.02], '#b9cdf2', 6, [Math.PI / 2, 0, 0]), m.ball(0.14, [0, 0, 0.1], '#ffd75a', 8)];
const jaw: Part[] = [-0.45, -0.15, 0.15, 0.45].map((x) => m.cone(0.13, 0.55, [x, 0, 0], '#d8dbe4', 4));
const halo: Part[] = Array.from({ length: 12 }, (_, i) => m.ball(0.08, [Math.sin(i * 0.524) * 0.7, 0, Math.cos(i * 0.524) * 0.25], '#8fe4ff', 6, true));
const flash: Part[] = [m.ball(1, [0, 0, 0], '#ffb02e', 10, true), m.ball(0.62, [0, 0.1, 0.5], '#ffe57a', 9, true)];
const shard: Part[] = [m.box([0.2, 0.2, 0.2], [0, 0, 0], '#ff6a1f', [0.5, 0.5, 0], true)];
const bar: Part[] = [m.box([1.9, 0.15, 0.12], [0, 0, 0], '#e8354a', [0, 0, 0.5], true), m.box([1.9, 0.15, 0.12], [0, 0, 0], '#e8354a', [0, 0, -0.5], true)];

// ---- Vampir baskını ----

const CAPE = '#17141f', CAPE_IN = '#a5182f';
/** Gölgenin yüksek yakası, parlayan gözleri ve dişleri; kim olduğunu belli etmez. */
const fiend: Part[] = [
  m.box([0.2, 0.52, 0.05], [-0.25, 1.52, -0.1], CAPE, [0, 0.35, 0.5]), m.box([0.2, 0.52, 0.05], [0.25, 1.52, -0.1], CAPE, [0, -0.35, -0.5]),
  m.box([0.15, 0.4, 0.03], [-0.23, 1.5, -0.06], CAPE_IN, [0, 0.35, 0.5]), m.box([0.15, 0.4, 0.03], [0.23, 1.5, -0.06], CAPE_IN, [0, -0.35, -0.5]),
  m.ball(0.042, [-0.068, 1.5, 0.175], '#ff2a3d', 6, true), m.ball(0.042, [0.068, 1.5, 0.175], '#ff2a3d', 6, true),
  m.cone(0.022, 0.09, [-0.04, 1.37, 0.17], '#ffffff', 4, [Math.PI, 0, 0], true), m.cone(0.022, 0.09, [0.04, 1.37, 0.17], '#ffffff', 4, [Math.PI, 0, 0], true),
];
/** Pelerinin bir kanadı; omuzdan `side` yönüne açılır, ucu tırtıklıdır. */
const cape = (side: number): Part[] => {
  const x = (v: number) => v * side;
  const panel = (points: Vec3[]) => m.quad(points, CAPE);
  return [
    panel([[0, 1.3, -0.14], [x(0.55), 1.52, -0.14], [x(0.5), 0.62, -0.14], [0, 0.35, -0.14]]),
    panel([[x(0.55), 1.52, -0.14], [x(1.15), 1.3, -0.14], [x(0.86), 0.92, -0.14], [x(0.5), 0.62, -0.14]]),
    panel([[x(1.15), 1.3, -0.14], [x(1.32), 0.5, -0.14], [x(0.98), 0.74, -0.14], [x(0.86), 0.92, -0.14]]),
    // Kırmızı astar
    m.quad([[x(0.08), 1.22, -0.12], [x(0.56), 1.4, -0.12], [x(0.48), 0.74, -0.12], [x(0.08), 0.52, -0.12]], CAPE_IN),
    m.quad([[x(0.56), 1.4, -0.12], [x(1.06), 1.22, -0.12], [x(0.84), 0.98, -0.12], [x(0.48), 0.74, -0.12]], CAPE_IN),
    m.box([1.2, 0.05, 0.05], [x(0.56), 1.42, -0.13], CAPE_IN, [0, 0, side * 0.02]),
  ];
};
const capeL = cape(-1), capeR = cape(1);
/** Yarasa: kanatlar yukarıda ve aşağıda iki poz. */
const bat = (lift: number): Part[] => {
  const wing = (s: number): Part => m.quad([[s * 0.06, 0.05, 0], [s * 0.42, 0.05 + lift, 0], [s * 0.3, -0.09 + lift * 0.4, 0], [s * 0.06, -0.08, 0]], '#171320', true);
  return [m.ball(0.1, [0, 0, 0], '#171320', 7, true), m.cone(0.035, 0.09, [-0.05, 0.11, 0], '#171320', 4, undefined, true), m.cone(0.035, 0.09, [0.05, 0.11, 0], '#171320', 4, undefined, true),
    wing(-1), wing(1), m.ball(0.022, [-0.035, 0.02, 0.095], '#ff3b4d', 4, true), m.ball(0.022, [0.035, 0.02, 0.095], '#ff3b4d', 4, true)];
};
const batUp = bat(0.2), batDown = bat(-0.14);
/** Boyundaki iki diş izi. */
const marks: Part[] = [m.ball(0.075, [-0.09, 0, 0], '#ff2038', 7, true), m.ball(0.075, [0.09, -0.04, 0], '#ff2038', 7, true), m.cone(0.05, 0.16, [-0.09, -0.11, 0], '#c3102a', 5, [Math.PI, 0, 0], true)];
const smoke: Part[] = [m.ball(0.34, [0, 0, 0], '#3a3348', 8), m.ball(0.24, [0.28, -0.08, 0.05], '#2c2738', 8), m.ball(0.22, [-0.27, -0.04, 0.02], '#4a4258', 8)];
/** Ölenin ardından yükselen ruh. */
const ghost: Part[] = [
  m.ball(0.24, [0, 0.3, 0], '#dff4ff', 10, true), m.taper(0.2, 0.3, 0.34, [0, 0.08, 0], '#cfeaff', 10), m.cone(0.3, 0.3, [0, -0.22, 0], '#b9dcf7', 8, [Math.PI, 0, 0], true),
  m.ball(0.04, [-0.08, 0.33, 0.22], '#2b3b55', 5, true), m.ball(0.04, [0.08, 0.33, 0.22], '#2b3b55', 5, true),
];
const spark: Part[] = [m.box([0.16, 0.035, 0.035], [0, 0, 0], '#fff3b0', [0, 0, 0.7], true), m.box([0.16, 0.035, 0.035], [0, 0, 0], '#fff3b0', [0, 0, -0.7], true)];

const killerMask: Part[] = [
  m.box([0.3, 0.32, 0.04], [0, 1.47, 0.185], '#e9e2d0'), m.taper(0.15, 0.09, 0.09, [0, 1.28, 0.16], '#e9e2d0', 8),
  ...[-1, 1].map((k) => m.box([0.09, 0.035, 0.02], [k * 0.07, 1.51, 0.21], '#140c10', [0, 0, k * 0.35], true)),
  m.box([0.02, 0.2, 0.02], [0.055, 1.38, 0.21], '#8c1830', [0, 0, 0.3], true),
];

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
const LIGHTS = ['#ffcf73', '#1b2036', '#9fe8a8', '#ff8a2a', '#ff6b5e', '#7a5a58', '#4a2038'];
const PANES = LIGHTS.map((color) => [m.box([3.4, 2.4, 0.1], [0, 2.0, -1.3], color, undefined, true)]);
const facades = new Map<string, Rig[]>();

interface State {
  me: Vec3; meTilt: number; meTurn: number; tremble: number;
  shade: Vec3; shadeOn: boolean; vampire: boolean;
  /** Pelerin açıklığı 0..1, yarasaların ilerleyişi (-1: yok). */
  cape: number; swarm: number; scatter: number;
  bite: number; bolt: number; shield: number; jaws: number;
  plus: number; halo: number; blast: number; bar: boolean; shake: number;
  soul: number; lightOut: boolean;
  /** Vampir aşağıdan yükselirken dumanın ilerleyişi (-1: yok). */
  rising: number;
  /** Maskeli katil: bıçağın kalkışı ve inişi (-1: yok). */
  killer: boolean; raise: number; stab: number;
  /** Gölgenin adımları ve sağ kolu; kurbanın kolları. */
  walking: boolean; reach: number; fright: number;
  /** Yanımdaki dikenli tuzak görünür mü; gölge ona basıp geri çekilir. */
  trapOn: boolean; hop: number;
}

const fresh = (): State => ({
  me: HOME, meTilt: 0, meTurn: -0.45, tremble: 0, shade: OUTSIDE, shadeOn: false, vampire: false,
  cape: 0, swarm: -1, scatter: -1, bite: -1, bolt: -1, shield: -1,
  jaws: -1, plus: -1, halo: -1, blast: -1, bar: false, shake: 0, soul: -1, lightOut: false, rising: -1,
  killer: false, raise: -1, stab: -1, walking: false, reach: 0, fright: 0, trapOn: false, hop: 0,
});

/** Vampirin durduğu yer: kurbanın hemen arkasında, solunda. */
const LURK: Vec3 = [-0.52, -0.04, -0.6];
/** Penceredeki tuzak: benim yanımda, ön tarafta. */
const TRAP_SPOT: Vec3 = [-0.4, 0, -0.45];

function apply(s: State, b: Beat, p: number, running: boolean): void {
  switch (b.action) {
    case 'yarasalar':
      s.swarm = p;
      s.fright = smooth(p * 2);
      if (running) { s.tremble = p * 0.025; s.meTurn = -0.45 - smooth(p) * 0.5; }
      break;
    case 'belir':
      // Yarasalar dağılırken aşağıdan yükselir, pelerinini açar.
      s.swarm = -1; s.vampire = true; s.shadeOn = true;
      s.rising = running ? p : -1;
      s.shade = [LURK[0], LURK[1] - (1 - smooth(p * 1.4)) * 2.4, LURK[2]];
      s.cape = smooth((p - 0.35) / 0.65);
      if (running) { s.tremble = 0.02; s.meTurn = 0.35 * smooth(p) - 0.45; }
      break;
    case 'isir': {
      // Geri çekilip boyna atılır.
      const lunge = smooth((p - 0.3) / 0.22);
      s.cape = 1 - 0.35 * lunge;
      s.shade = [LURK[0] - (1 - lunge) * smooth(p / 0.3) * 0.22 + lunge * 0.62, LURK[1] + smooth(p / 0.3) * 0.18 - lunge * 0.34, LURK[2] + lunge * 0.5];
      s.meTurn = -0.1;
      s.meTilt = -0.18 * lunge;
      if (p > 0.45) s.bite = (p - 0.45) / 0.55;
      if (running && p > 0.45) s.shake = (1 - p) * 0.14;
      break;
    }
    case 'dagil':
      s.vampire = false; s.shadeOn = false; s.cape = 0; s.bite = -1; s.scatter = p;
      break;
    case 'ruh': s.soul = p; break;
    case 'kapidanGir':
      s.shadeOn = true; s.killer = false; s.stab = -1; s.raise = -1;
      s.shade = mix(OUTSIDE, NEAR, smooth(p));
      s.walking = running;
      break;
    case 'atesEt': s.reach = -1.5; if (running) s.bolt = .5+4*Math.pow(p-.5,3); break;
    case 'iyilestir': if (running) s.reach = -1.4 + Math.sin(p * 22) * 0.35; break;
    case 'sinsi':
      s.shadeOn = true; s.killer = true;
      s.shade = mix(OUTSIDE, LURK, smooth(p));
      s.walking = running;
      if (running && p > 0.6) s.meTurn = -0.45 - (p - 0.6) * 0.5;
      break;
    case 'kaldir':
      s.raise = smooth(p * 1.6); s.reach = -0.2 - smooth(p * 1.6) * 2.6; s.meTurn = -0.65;
      s.fright = smooth((p - 0.4) * 2.5);
      if (running && p > 0.5) s.tremble = 0.025;
      break;
    case 'sapla': {
      const lunge = smooth((p - 0.1) / 0.25);
      s.stab = p; s.reach = -2.8 + lunge * 2.1; s.fright = 1;
      s.shade = [LURK[0] + lunge * 0.5, LURK[1], LURK[2] + lunge * 0.35];
      s.meTilt = -0.2 * lunge;
      if (running && p > 0.25) s.shake = (1 - p) * 0.14;
      break;
    }
    case 'vur': {
      const down = smooth(p * 2);
      s.killer = true; s.raise = 1; s.stab = p; s.reach = -2.8 + down * 2.1; s.fright = 1;
      if (running) s.shake = (1 - p) * 0.14;
      break;
    }
    case 'yesilArtilar': s.plus = p; if (p > 0.5) s.shadeOn = false; break;
    case 'engelle': s.bar = true; s.reach = -1.6; s.shade = mix(NEAR, [-0.15, 0, -0.5], p); break;
    case 'tuzakKapan': {
      // Tuzak benim yanımda durur. Gölge yaklaşıp ona basar, tuzak kapanır, gölge sıçrayıp geri çekilir.
      s.trapOn = true;
      const toward = smooth(p / 0.34) * (1 - smooth((p - 0.7) / 0.3));
      if (s.shadeOn) {
        s.shade = [LURK[0] + (TRAP_SPOT[0] + 0.02 - LURK[0]) * toward, LURK[1], LURK[2] + (TRAP_SPOT[2] - 0.12 - LURK[2]) * toward];
        s.walking = running && (p < 0.34 || p > 0.7) && !s.vampire;
        if (p > 0.36 && p < 0.6) s.hop = Math.sin(((p - 0.36) / 0.24) * Math.PI) * 0.45;
      }
      s.jaws = clamp((p - 0.34) / 0.1);
      if (running && p > 0.34 && p < 0.62) s.shake = 0.07;
      s.fright = p > 0.36 ? smooth((p - 0.36) * 4) * 0.7 : 0;
      break;
    }
    case 'kalkan':
      s.shield = p;
      // Kalkana çarpan gölge geri savrulur.
      s.shade = [LURK[0] - Math.sin(clamp(p * 2) * Math.PI) * 0.25 - clamp(p * 2 - 1) * 0.3, LURK[1], LURK[2]];
      if (running && p < 0.3) s.shake = 0.08;
      break;
    case 'yelek': s.halo = p; s.bite = -1; s.meTilt = 0; s.shade = mix(s.shade, LURK, smooth(p * 3)); s.cape = 1; break;
    case 'patlama':
      if (running) { s.blast = p; s.shake = (1 - p) * 0.2; }
      else s.lightOut = true;
      break;
    case 'yereDus':
      s.fright = 1;
      s.meTilt = -p * 0.7;
      s.me = [HOME[0] + p * 0.35, -p * p * 2.6, HOME[2]];
      if (p >= 1) s.lightOut = true;
      break;
    case 'kalk': {
      const up = smooth(p);
      s.lightOut = false; s.fright = 1 - up; s.meTilt = -0.7 * (1 - up);
      s.me = [HOME[0] + (1 - up) * 0.35, -(1 - up) * (1 - up) * 2.6, HOME[2]];
      break;
    }
    case 'kac':
      s.shade = mix(s.killer ? LURK : NEAR, OUTSIDE, p);
      s.walking = running; s.reach = 0; s.raise = -1; s.stab = -1;
      if (p >= 1) s.shadeOn = false;
      break;
  }
}

/** Olaylar sırayla oynar; t saniye. Son kare olduğu gibi kalır. */
export function cutsceneFrame(events: SceneId[], character: CharacterId, isDark: boolean, t: number): Frame {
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

  const running = left > -EVENT_GAP;
  const jitter = Math.sin(t * 70) * s.shake;
  const shiver = Math.sin(t * 46) * s.tremble;
  // Tuzak gölgeye kapanır; gölge yoksa (yakalanan sensen) sana.
  const caught = TRAP_SPOT;
  const gap = 1.1 - 0.75 * s.jaws;
  const biting = s.bite >= 0 && s.bite < 0.8;
  const stabbed = s.stab > 0.3;
  // Pencerenin içindeki ışık: olayın rengine göre değişir, yarasalar gelince titreyip kararır.
  const flicker = s.swarm >= 0 && Math.sin(t * 31) + Math.sin(t * 17) > 0.2;
  const glow = s.lightOut ? '#1b2036' : s.plus >= 0 ? '#9fe8a8' : s.blast >= 0 ? '#ff8a2a'
    : biting ? (Math.sin(s.bite * 30) > -0.3 ? '#ff6b5e' : '#4a2038')
    : stabbed && running ? (Math.sin(t * 30) > -0.3 ? '#ff6b5e' : '#4a2038')
    : s.vampire || s.raise >= 0 ? '#4a2038' : flicker ? '#7a5a58' : '#ffcf73';
  const knifeAt = handAt(s.shade, 0.8, 1, s.reach, BIG);
  const rigs: Rig[] = [
    ...LIGHTS.map((color, i) => flat(`light${i}`, PANES[i], [0, 0, 0], { visible: color === glow })),
    // Korkunca kurbanın kolları havaya kalkar.
    ...figure('me', m.figure(character), [s.me[0] + jitter + shiver, s.me[1], s.me[2]], s.meTurn,
      { legL: 0, legR: 0, armL: s.fright * (-2.3 + Math.sin(t * 17) * 0.2) + Math.sin(t * 1.6) * 0.05, armR: s.fright * (-2.3 - Math.sin(t * 15) * 0.2) - Math.sin(t * 1.6) * 0.05 },
      { scale: BIG, visible: s.me[1] > -2.2, tilt: s.meTilt }),
    ...figure('shade', m.shadowFigure(), [s.shade[0], s.shade[1] + s.hop + (s.walking ? bob(t * 9) : 0), s.shade[2]], s.vampire ? 0.55 : 0.8,
      s.walking ? stride(t * 9, 0.8) : { legL: 0, legR: 0, armL: s.vampire ? -1.1 : 0, armR: s.vampire ? -1.1 : s.reach },
      { visible: s.shadeOn, scale: s.vampire ? BIG * 1.08 : BIG }),
    // Katilin yüzünde boş, soluk bir maske; elinde büyük bıçak.
    rig('mask', killerMask, [s.shade[0], s.shade[1] + (s.walking ? bob(t * 9) : 0), s.shade[2]], { rotY: 0.8, scale: BIG, visible: s.shadeOn && s.killer }),
    rig('knife', blade, knifeAt, { rotY: Math.PI / 2, tilt: s.stab >= 0 ? -0.5 + smooth((s.stab - 0.1) / 0.25) * 2.4 : -0.5, scale: 1.5, visible: s.shadeOn && s.killer }),
    rig('slash', slash, [HOME[0] - 0.25, 1.75, 0.15], { rotY: 0, scale: 0.8 + Math.max(0, s.stab - 0.25) * 1.2, visible: s.stab > 0.25 && s.stab < 0.75 }),
    rig('fiend', fiend, [s.shade[0], s.shade[1] + s.hop, s.shade[2]], { rotY: 0.55, visible: s.shadeOn && s.vampire, scale: BIG * 1.08 }),
    rig('capeL', capeL, [s.shade[0], s.shade[1] + s.hop, s.shade[2]], { rotY: 0.55 - (1 - s.cape) * 1.2, visible: s.shadeOn && s.vampire, scale: BIG * (0.55 + 0.6 * s.cape) }),
    rig('capeR', capeR, [s.shade[0], s.shade[1] + s.hop, s.shade[2]], { rotY: 0.55 + (1 - s.cape) * 1.2, visible: s.shadeOn && s.vampire, scale: BIG * (0.55 + 0.6 * s.cape) }),
    rig('marks', marks, [HOME[0] - 0.16 + jitter, 1.74, 0.02], { visible: biting, scale: 0.8 + Math.sin(t * 20) * 0.2 }),
    rig('bolt', bolt, mix([s.shade[0] + 0.5, 1.55, -0.3], [HOME[0], 1.55, -0.3], clamp(s.bolt)), { visible: s.bolt >= 0 }),
    rig('muzzle', flash, [s.shade[0] + 0.55, 1.55, -0.3], { visible: s.bolt >= 0 && s.bolt < 0.3, scale: 0.22 }),
    rig('shield', shieldParts, [0.02, 1.55, -0.15], { visible: s.shield >= 0, scale: s.shield >= 0 ? 0.6 + 0.6 * smooth(s.shield * 4) + Math.sin(t * 18) * 0.03 : 1 }),
    rig('trap', trapWin, [TRAP_SPOT[0] + jitter, 1.0 + (s.jaws >= 0.5 ? Math.sin(clamp((s.jaws - 0.5) * 2) * Math.PI) * 0.3 : 0), TRAP_SPOT[2]],
      { visible: s.trapOn, scale: 2.1 - 0.8 * clamp(s.jaws) }),
    rig('halo', halo, [HOME[0], 1.55 + Math.sin(t * 8) * 0.25, HOME[2] + 0.2], { visible: s.halo >= 0 }),
    rig('bar', bar, [0, 2.0, 0.34], { visible: s.bar }),
    rig('flash', flash, [0.2, 2.0, 0], { visible: s.blast >= 0 && s.blast < 0.6, scale: 0.3 + clamp(s.blast) * 2.4 }),
    rig('ghost', ghost, [HOME[0] + 0.25 + Math.sin(t * 5) * 0.14, 0.9 + Math.max(0, s.soul) * 2.3, 0.35], { visible: s.soul >= 0 && s.soul < 0.97, scale: 1.1 - 0.4 * Math.max(0, s.soul) }),
  ];
  // Yarasalar: dışarıdan pencereye dolup gölgenin yerinde toplanır; kaçarken aynı yoldan dağılır.
  for (let i = 0; i < 14; i++) {
    const coming = s.swarm >= 0;
    const late = (i % 5) * 0.08;
    const k = coming ? smooth((s.swarm - late) / (1 - late)) : smooth((s.scatter - late * 0.5) / 0.8);
    const side = i % 2 ? 1 : -1;
    const far: Vec3 = [side * (2.6 + (i % 4) * 0.5), 2.2 + ((i * 7) % 11) * 0.17, 1.3];
    const near: Vec3 = [LURK[0] + Math.sin(i * 2.4) * 0.6, 1.9 + Math.cos(i * 1.7) * 0.7, i % 3 === 0 ? 0.45 : -0.3];
    const at3 = coming ? mix(far, near, k) : mix(near, far, k);
    const swirl = Math.sin(k * Math.PI) * 0.7;
    const pos: Vec3 = [at3[0] + Math.sin(t * 7 + i) * swirl, at3[1] + Math.cos(t * 9 + i * 2) * swirl * 0.6 + Math.sin(t * 12 + i) * 0.06, at3[2]];
    const up = Math.sin(t * 24 + i * 2) > 0;
    const on = (coming && s.swarm > late) || (s.scatter >= 0 && s.scatter < 0.95);
    rigs.push(rig(`batA${i}`, batUp, pos, { visible: on && up, scale: 0.8 + (i % 3) * 0.2 }));
    rigs.push(rig(`batB${i}`, batDown, pos, { visible: on && !up, scale: 0.8 + (i % 3) * 0.2 }));
  }
  // Gölgenin belirdiği ve kaybolduğu yerde koyu duman.
  const puffAt = s.scatter >= 0 ? s.scatter : s.rising >= 0 && s.rising < 0.45 ? 0.3 - s.rising * 0.5 : -1;
  for (let i = 0; i < 5; i++) {
    rigs.push(rig(`fog${i}`, smoke, [LURK[0] + (i - 2) * 0.34, 1.15 + (i % 2) * 0.35 + Math.max(0, puffAt) * 0.8, -0.4],
      { visible: puffAt >= 0 && puffAt < 0.6, scale: 0.5 + Math.sin(clamp(puffAt / 0.6) * Math.PI) * 0.8 }));
  }
  for (let i = 0; i < 10; i++) {
    const rise = (Math.max(0, s.plus) * 1.6 + i * 0.1) % 1;
    rigs.push(rig(`plus${i}`, plus, [HOME[0] - 0.2 + Math.sin(i * 2.4 + rise * 4) * 0.9, 1.1 + rise * 2.6, 0.35 + (i % 3) * 0.12],
      { visible: s.plus >= 0, scale: 0.7 + (i % 3) * 0.2 }));
    const d = clamp(s.blast) * 3;
    rigs.push(rig(`shard${i}`, shard, [
      0.2 + Math.sin(i * 0.63) * d, Math.max(0.1, 2 + Math.cos(i * 0.63) * d - d * d * 0.25), 0.3 + d * 0.5,
    ], { visible: s.blast >= 0, rotY: d * 3, tilt: d }));
    // Kalkan, tuzak ve yelek çarpışmalarında kıvılcım.
    const hit = s.shield >= 0 && s.shield < 0.6 ? s.shield / 0.6 : s.jaws >= 1 && s.jaws <= 1 && s.halo < 0 ? 0.5 : s.halo >= 0 && s.halo < 0.5 ? s.halo * 2 : -1;
    const reach = 0.3 + Math.max(0, hit) * 1.2;
    const centre: Vec3 = s.jaws >= 0 ? [caught[0], 1.55, 0.2] : [0, 1.6, 0.25];
    rigs.push(rig(`spark${i}`, spark, [centre[0] + Math.sin(i * 0.63 + 0.2) * reach, centre[1] + Math.cos(i * 0.63 + 0.2) * reach, centre[2]],
      { visible: hit >= 0, scale: 1.2 - Math.max(0, hit) * 0.6 }));
    const puffUp = clamp((s.blast - 0.2) / 0.8);
    rigs.push(rig(`blastSmoke${i}`, smoke, [0.2 + Math.sin(i * 2.1) * puffUp * 1.3, 1.7 + Math.cos(i * 1.3) * 0.4 + puffUp * 0.9, -0.2 + (i % 3) * 0.2],
      { visible: s.blast >= 0.2, scale: 0.4 + Math.sin(puffUp * Math.PI) * 1.1 }));
  }
  const zoom = s.plus>=0 ? .48*Math.sin(Math.PI*s.plus) : s.bolt>=0 ? .34*Math.sin(Math.PI*s.bolt) : s.stab >= 0 ? smooth(s.stab * 3) * (1 - smooth((s.stab - 0.75) * 4)) : s.raise >= 0 ? s.raise * 0.35 : s.bite >= 0 ? smooth(s.bite * 2.5) * (1 - smooth((s.bite - 0.75) * 4)) : s.soul >= 0 ? 0 : s.vampire ? s.cape * 0.25 : 0;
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
    camera: { target: [jitter * 0.5 - 0.1 * zoom, 2.15, 0], width: 6.2 - zoom * 1.5, height: 4.7 - zoom * 1.1, center: 0, yaw: 0, pitch: 0.1 },
  };
}

// ---- İdam sahnesi: herkes görür, asılan kendi renkleriyle görünür ----

export const GALLOWS_SECONDS = 4.6;
/** Kapağın açıldığı an (sn); ses de bu anda çalar. */
export const TRAPDOOR_AT = 2.4;

const DECK = 1.2;
const WOOD = '#6b3f26', DARK_WOOD = '#47291a';
const noose: Part[] = Array.from({ length: 14 }, (_, i) =>
  m.ball(0.05, [Math.sin(i * 0.449) * 0.22, 2.68, -0.02 + Math.cos(i * 0.449) * 0.22], '#c9a86a', 6));
/** İp kirişe bağlıdır; parçalar kirişten uzaklaştıkça daha çok sallanır. */
const ROPE_TOP = 4.36, ROPE_END = 2.68, ROPE_BITS = 12;
const ropeBit: Part[] = [m.box([0.06, (ROPE_TOP - ROPE_END) / ROPE_BITS + 0.02, 0.06], [0, 0, 0], '#c9a86a')];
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
  const soul = clamp((t - TRAPDOOR_AT - 0.9) / 1.3);
  // Kapak açılmadan önce titrer, kamera usulca yaklaşır.
  const dread = t < TRAPDOOR_AT ? clamp((t - 0.8) / 1.4) : 0;
  const near = smooth(t / TRAPDOOR_AT) * 0.22;
  // Kapak açılınca ip sallanır ve yavaşça durur.
  const free = t - TRAPDOOR_AT - 0.3; // beden ilmikten ayrıldıktan sonra
  const swing = free > 0 ? Math.sin(free * 6) * 0.3 * Math.exp(-free * 1.1) : 0;
  // Kapak açılınca beden biraz çöker, ip gerilir; cansız beden ilmikte asılı kalıp usulca sallanır.
  const y = DECK - 0.3 * smooth(fall) + (free > 0 ? Math.sin(free * 7) * 0.05 * Math.exp(-free * 1.2) : 0);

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
      ...[-1,1].flatMap((side)=>[0,1,2].map(i=>{
        const shock=smooth((t-TRAPDOOR_AT-.065*i)/.28)*(1-smooth((t-TRAPDOOR_AT-.5)/1.1));
        return rig('crowd'+side+'-'+i,m.character(DEFAULT_LOOKS[(side>0?3:0)+i]),
          [side*(1.95+.57*i+.16*shock),0,.88-.24*i],{rotY:-side*1.98,scale:.8,tilt:-.23*shock});
      })),
      rig('me', m.character(character), [Math.sin(t * 41) * 0.018 * dread + swing, y, 0.05], { scale: 1.1 }),
      rig('hatch', hatch, [0, DECK - 0.06, -0.45], { tilt: open * 1.45 }),
      // Boş kalan ilmik yerinde sallanır.
      rig('noose', noose, [swing, y - DECK, 0.05]),
      ...Array.from({ length: ROPE_BITS }, (_, i) => {
        const k = (i + 0.5) / ROPE_BITS;
        return rig(`rope${i}`, ropeBit, [swing * k, ROPE_TOP - k * (ROPE_TOP - ROPE_END - (y - DECK)), -0.3]);
      }),
      rig('ghost', ghost, [Math.sin(t * 4) * 0.18, 1.5 + soul * 2.6, 0.95], { visible: soul > 0 && soul < 0.97, scale: 1.25 - soul * 0.5 }),
    ],
    labels: [],
    camera: { target: [0, 2.15, 0], width: 8.4 - near * 6, height: 5.4 - near * 3.2, center: 0, yaw: 0, pitch: 0.2 },
  };
}

// ---- Gece canlandırması: kamera yaklaşır, senin gidişin ve gelen gri gölgeler oynar ----

/** Kapının önüne kurulan kapan. */
const snare: Part[] = [
  m.cyl(0.55, 0.06, [0, 0.04, 0], '#4a4550', 14), m.cyl(0.2, 0.09, [0, 0.07, 0], '#c9a86a', 10),
  ...Array.from({ length: 10 }, (_, i) => m.cone(0.09, 0.3, [Math.sin(i * 0.628) * 0.55, 0.2, Math.cos(i * 0.628) * 0.55], '#e4e7ef', 4, undefined, true)),
];
/** Pencerede yanımda duran dikenli tuzak: koyu demir taban, çelik dikenler. */
const trapWin: Part[] = [
  m.cyl(0.55, 0.07, [0, 0.03, 0], '#2f2b33', 14), m.cyl(0.2, 0.1, [0, 0.08, 0], '#c9a86a', 10),
  ...Array.from({ length: 12 }, (_, i) => m.cone(0.085, 0.38, [Math.sin(i * 0.5236) * 0.46, 0.25, Math.cos(i * 0.5236) * 0.46], i % 2 ? '#aab0bf' : '#8a90a0', 4)),
];
const blade: Part[] = [
  m.cone(0.13, 0.8, [0, 0.35, 0], '#eef1f7', 4, undefined, true), m.box([0.42, 0.09, 0.12], [0, -0.08, 0], '#e9bd5f', undefined, true),
  m.box([0.1, 0.3, 0.1], [0, -0.27, 0], '#6b3f26', undefined, true),
];
const bombBall: Part[] = [m.ball(0.3, [0, 0, 0], '#24222c', 10), m.box([0.14, 0.14, 0.14], [0, 0.32, 0], '#8b7a70'), m.ball(0.09, [0.06, 0.46, 0], '#ffb12e', 6, true)];
// Her rolün kendine ait eşyaları ve işaretleri.
const ringOf = (n: number, r: number, size: number, color: string, flatRing = false): Part[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return m.ball(size, flatRing ? [Math.sin(a) * r, 0, Math.cos(a) * r] : [Math.sin(a) * r, Math.cos(a) * r, 0], color, 6, true);
});
/** Kahin: mor kristal küre, çevresinde yıldızlar, yerde büyü halkası. */
const crystal: Part[] = [m.ball(0.25, [0, 0, 0], '#b77bff', 12, true), m.ball(0.12, [-0.07, 0.09, 0.14], '#f1ddff', 7, true), m.taper(0.14, 0.2, 0.1, [0, -0.27, 0], '#e9bd5f', 10)];
const star: Part[] = [m.box([0.17, 0.045, 0.045], [0, 0, 0], '#f3d8ff', undefined, true), m.box([0.045, 0.17, 0.045], [0, 0, 0], '#f3d8ff', undefined, true)];
const rune: Part[] = [...ringOf(18, 1.15, 0.065, '#a45cff', true), ...ringOf(6, 0.75, 0.1, '#d9b3ff', true)];
/** Dedektif: büyüteç ve bulduğu iz. */
const lens: Part[] = [...ringOf(18, 0.34, 0.06, '#f2c45a'), m.cyl(0.3, 0.03, [0, 0, 0], '#9fdcff', 16, [Math.PI / 2, 0, 0], true),
  m.box([0.11, 0.42, 0.09], [0, -0.56, 0], '#6b3f26'), m.box([0.1, 0.1, 0.02], [-0.11, 0.11, 0.05], '#ffffff', [0, 0, 0.7], true)];
const clueMark: Part[] = [m.box([0.14, 0.42, 0.14], [0, 0.18, 0], '#ffd23a', undefined, true), m.ball(0.09, [0, -0.16, 0], '#ffd23a', 8, true)];
/** Gözcü: dürbün ve her şeyi gören göz. */
const spyglass: Part[] = [m.cyl(0.09, 0.34, [0, 0, 0.1], '#8a5a2e', 10, [Math.PI / 2, 0, 0]), m.cyl(0.115, 0.26, [0, 0, 0.38], '#e9bd5f', 10, [Math.PI / 2, 0, 0]), m.cyl(0.095, 0.03, [0, 0, 0.53], '#bfeaff', 10, [Math.PI / 2, 0, 0], true)];
const eye: Part[] = [
  ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((k) => m.ball(0.075, [i * 0.17, k * 0.34 * Math.cos((i / 4) * (Math.PI / 2)), 0], '#fff3c4', 6, true))),
  m.ball(0.2, [0, 0, 0], '#49d3ff', 10, true), m.ball(0.1, [0, 0, 0.17], '#101830', 8, true), m.ball(0.035, [0.05, 0.06, 0.26], '#ffffff', 5, true),
];
/** İz Sürücü: fener ve parlayan ayak izleri. */
const lantern: Part[] = [m.box([0.2, 0.24, 0.2], [0, -0.2, 0], '#ffcf5a', undefined, true), m.cone(0.18, 0.12, [0, -0.02, 0], '#3b2a20', 4), m.box([0.24, 0.04, 0.24], [0, -0.33, 0], '#3b2a20'), m.cyl(0.02, 0.1, [0, 0.07, 0], '#3b2a20', 6)];
const print: Part[] = [m.cyl(0.13, 0.03, [0, 0, 0.05], '#ffb347', 10, undefined, true), ...[-0.08, 0, 0.08].map((x) => m.ball(0.04, [x, 0, 0.21], '#ffb347', 5, true))];
/** Doktor: iksir şişesi. */
const potion: Part[] = [m.ball(0.15, [0, 0, 0], '#4ee08a', 10, true), m.cyl(0.06, 0.14, [0, 0.17, 0], '#d9f6ff', 8), m.cyl(0.07, 0.05, [0, 0.26, 0], '#8a5a2e', 8)];
/** Muhafız: mızrak. */
const spear: Part[] = [m.cyl(0.035, 1.9, [0, 0.35, 0], '#8a5a2e', 6), m.cone(0.11, 0.34, [0, 1.45, 0], '#eef1f7', 4, undefined, true), m.box([0.2, 0.06, 0.06], [0, 1.26, 0], '#e9bd5f')];
/** Engelleyici: kapıya çakılan tahtalar ve çekiç. */
const plank: Part[] = [m.box([1.7, 0.2, 0.08], [0, 0, 0], '#9a6236'), ...[-0.7, 0.7].map((x) => m.ball(0.05, [x, 0, 0.06], '#eef1f7', 6, true))];
const hammer: Part[] = [m.box([0.08, 0.46, 0.08], [0, 0.14, 0], '#8a5a2e'), m.box([0.34, 0.16, 0.16], [0, 0.42, 0], '#c9ced8')];
/** Vuruş ve kapı tıklatma çizgileri. */
const knocks: Part[] = [-0.7, 0, 0.7].map((a) => m.box([0.07, 0.24, 0.05], [Math.sin(a) * 0.32, Math.cos(a) * 0.32, 0], '#fff3b0', [0, 0, -a], true));
const slash: Part[] = Array.from({ length: 9 }, (_, i) => {
  const a = -1.1 + i * 0.27;
  return m.box([0.26, 0.11 - Math.abs(i - 4) * 0.018, 0.04], [Math.sin(a) * 0.62, Math.cos(a) * 0.62, 0], '#f4f7ff', [0, 0, -a], true);
});

/** Kapıdan meydanın kenarından geçip öbür kapıya; k 0..1. */
function path(from: Vec3, to: Vec3, k: number): { pos: Vec3; rotY: number } {
  const via: Vec3 = [PLAZA[0] + 0.9, 0, PLAZA[2] + 0.9];
  return along([...aroundHall(from, via), ...aroundHall(via, to).slice(1)], k);
}
export function replayFrame(input: VillageInput, steps: Step[], t: number): Frame {
  const base = villageFrame({ ...input, night: true, commute: false, selected: null }, t);
  const house = (id: string) => lot(SEATS[Math.max(0, input.players.findIndex((p) => p.id === id))]);
  const { starts, total } = timeline(steps);
  const { walk, act, caught } = REPLAY;
  const rigs = [...base.rigs];
  const patch = (key: string, change: Partial<Rig>) => {
    const i = rigs.findIndex((r) => r.key === key);
    if (i >= 0) rigs[i] = { ...rigs[i], ...change };
  };

  /** Bir oyuncunun köydeki figürünü yeni duruşuyla değiştirir. */
  const redraw = (key: string, parts: Rig[]) => {
    for (const part of parts) {
      const i = rigs.findIndex((r) => r.key === part.key);
      if (i >= 0) rigs[i] = part; else rigs.push(part);
    }
  };

  let focus: Vec3 | null = null;
  const go = steps.find((s) => s.t === 'go');
  let goEnd = 0;
  if (go && go.t === 'go') {
    const from = house(input.you).door, target = house(go.house), to = target.door;
    // İşini kapının sağında, kameraya yan dönerek yapar; böylece hem kapı hem hareket görünür.
    const spot: Vec3 = go.deed === 'trap' ? [to[0] + 0.75, 0, to[2] - 0.75] : [to[0] + 0.62, 0, to[2] - 0.62];
    const facing = -0.5;
    const stuck = !!go.caught;
    goEnd = stuck ? walk + caught : walk * 2 + act;
    const back = clamp((t - walk - act) / walk);
    const moving = t < walk || (!stuck && back > 0 && back < 1);
    const p = back > 0 && !stuck ? path(spot, from, back) : path(from, stuck ? to : spot, clamp(t / walk));
    const shake = stuck && t > walk && t < goEnd ? Math.sin(t * 40) * 0.08 : 0;
    const visible = stuck || t < goEnd;
    const doing = !stuck && t >= walk && t < walk + act;
    const u = clamp((t - walk) / act);
    const ease = smooth(u * 4) * (1 - smooth((u - 0.85) / 0.15));

    let pose: Pose = moving ? stride(t * 10) : STILL;
    let rotY = p.rotY, low = 0;
    if (stuck && t >= walk) {
      // Tuzağa yakalanan çırpınır.
      pose = { legL: 0.2, legR: -0.2, armL: -2.6 + Math.sin(t * 22) * 0.5, armR: -2.6 - Math.sin(t * 19) * 0.5 };
    } else if (doing) {
      rotY = go.deed === 'guard' ? 0.45 : facing;
      const arms = (armL: number, armR: number): Pose => ({ legL: 0, legR: 0, armL: armL * ease, armR: armR * ease });
      switch (go.deed) {
        case 'visit': pose = arms(0.1, -1.5 + Math.sin(u * Math.PI * 8) * 0.4); break;
        case 'seer': pose = arms(-1.25 + Math.sin(t * 5) * 0.2, -1.25 - Math.sin(t * 5) * 0.2); break;
        case 'inspect': pose = arms(0.3, -1.45 + Math.sin(t * 4) * 0.25); low = 0.07 * ease; break;
        case 'watch': pose = arms(-1.9, -2.05); break;
        case 'track': pose = arms(-1.1 + Math.sin(t * 3) * 0.15, 0.3); low = 0.1 * ease; break;
        case 'heal': pose = arms(-0.3, -1.7 + Math.sin(t * 7) * 0.2); break;
        case 'guard': pose = arms(-1.3, -0.7); break;
        case 'block': pose = arms(-0.9, -1.6 + Math.sin(u * Math.PI * 9) * 0.9); break;
        case 'bomb': pose = arms(-0.9 - Math.sin(u * Math.PI) * 0.4, -0.9); low = 0.16 * Math.sin(clamp(u * 1.6) * Math.PI); break;
        case 'trap': pose = arms(-0.95 + Math.sin(t * 12) * 0.2, -0.95 - Math.sin(t * 12) * 0.2); low = 0.16 * ease; break;
        case 'knife': pose = arms(-0.3, Math.sin(u * Math.PI * 4) > 0 ? -2.7 : -0.8); break;
        case 'bite': pose = arms(-2.2 + Math.sin(t * 10) * 0.2, -2.2 - Math.sin(t * 10) * 0.2); break;
      }
    }
    const flight=go.deed==='bite' && moving && !stuck ? Math.sin(Math.PI*clamp(back>0?back:t/walk)) : 0;
    const pos: Vec3 = [p.pos[0] + shake, moving ? bob(t * 10) : -low, p.pos[2]];
    if(go.deed==='bite'){
      for(let j=0;j<3;j++){
        const a=t*6+j*2.094, up=Math.sin(29*t+j)>0;
        const point:Vec3=[pos[0]+Math.cos(a)*flight*.53,1+flight*(1.28+.24*Math.sin(a)),pos[2]+Math.sin(a)*flight*.53];
        for(const flap of [true,false])rigs.push(rig('flight'+j+flap,flap?batUp:batDown,point,{visible:visible&&flight>.15&&up===flap,scale:flight*1.25,rotY}));
      }
    }
    redraw(`player-${input.you}`, figure(`player-${input.you}`, m.figure(input.players.find((x) => x.id === input.you)!.character), pos, rotY, pose, { visible:visible&&flight<.52,scale:1-smooth(flight/.55)*.98 }));
    patch(`blob-player-${input.you}`, { pos: [pos[0], 0.075, pos[2]], visible });
    patch(`me-${input.you}`, { pos: [pos[0], 2.35 + Math.sin(t * 3) * 0.08, pos[2]], visible: visible && !doing });
    focus = pos;

    // Kapıda yapılan iş
    const fx = (key: string, parts: Part[], at3: Vec3, extra: Partial<Rig> = {}, on = true) =>
      rigs.push(rig(`fx-${key}`, parts, at3, { rotY: Math.PI / 4, ...extra, visible: doing && on }));
    const fwd = (d: number, y: number): Vec3 => [spot[0] + Math.sin(rotY) * d, y, spot[2] + Math.cos(rotY) * d];
    const rightHand = handAt(pos, rotY, 1, pose.armR), leftHand = handAt(pos, rotY, -1, pose.armL);
    const front: Vec3 = [Math.sin(target.rotY), 0, Math.cos(target.rotY)];
    const onDoor = (y: number, out: number): Vec3 => [target.home[0] + front[0] * out, y, target.home[2] + front[2] * out];
    const overDoor: Vec3 = [to[0], 2.75 + Math.sin(t * 6) * 0.1, to[2]];
    const pop = smooth(u * 3);

    if (go.deed === 'visit') {
      const hit = Math.sin(u * Math.PI * 8);
      fx('knock', knocks, [rightHand[0] - 0.12, rightHand[1] + 0.1, rightHand[2] + 0.12], { scale: 1.4 + Math.max(0, -hit) * 0.7 }, hit < -0.2);
    } else if (go.deed === 'seer') {
      const ball = fwd(0.72, 1.12 + Math.sin(t * 4) * 0.06);
      fx('crystal', crystal, ball, { scale: 0.5 + pop * 0.7 });
      fx('rune', rune, [spot[0], 0.08, spot[2]], { rotY: t * 1.6, scale: pop });
      for (let i = 0; i < 6; i++) {
        const a = t * 3 + i * 1.047;
        fx(`star${i}`, star, [ball[0] + Math.sin(a) * 0.62, ball[1] + Math.sin(a * 2 + i) * 0.22, ball[2] + Math.cos(a) * 0.62], { scale: 0.7 + Math.sin(t * 9 + i) * 0.3 });
      }
      fx('vision', eye, overDoor, { scale: smooth((u - 0.4) * 3) * 0.8 }, u > 0.4);
    } else if (go.deed === 'inspect') {
      for(let i=0;i<4;i++)fx('trail'+i,print,[to[0]+.24*i,.055,to[2]+.24*i+(i%2)*.14],{scale:smooth((u-i*.11)*6),rotY:-2.35});
      const sweep: Vec3 = [rightHand[0] + Math.sin(t * 4) * 0.12, rightHand[1] + 0.5, rightHand[2] - Math.sin(t * 4) * 0.12];
      fx('lens', lens, sweep, { scale: 0.6 + pop * 0.5 });
      fx('clue', clueMark, overDoor, { scale: Math.sin(clamp((u - 0.55) * 2.6) * Math.PI / 2) * 1.2 }, u > 0.55);
      for (let i = 0; i < 4; i++) fx(`glint${i}`, star, [to[0] + Math.sin(i * 1.9) * 0.45, 0.35 + i * 0.3, to[2] + Math.cos(i * 1.9) * 0.45], { scale: Math.max(0, Math.sin(t * 7 + i * 1.7)) });
    } else if (go.deed === 'watch') {
      fx('spyglass', spyglass, [rightHand[0], 1.5, rightHand[2]], { rotY });
      const blink = u % 0.45 > 0.4 ? 0.15 : 1;
      fx('eye', eye, [to[0], 3.0, to[2]], { scale: smooth(u * 2.5) * blink * 1.15 });
    } else if (go.deed === 'track') {
      fx('lantern', lantern, leftHand, { scale: 1.1 });
      // Ayak izleri kapıdan uzaklaşarak tek tek belirir.
      const away = Math.atan2(PLAZA[0] - to[0], PLAZA[2] - to[2]);
      for (let i = 0; i < 7; i++) {
        const d = 0.45 + i * 0.48, side = i % 2 ? 0.17 : -0.17;
        fx(`print${i}`, print, [to[0] + Math.sin(away) * d + Math.cos(away) * side, 0.09, to[2] + Math.cos(away) * d - Math.sin(away) * side], { rotY: away, scale: 1.2 }, u > 0.08 + i * 0.11);
      }
    } else if (go.deed === 'heal') {
      fx('potion', potion, [rightHand[0], rightHand[1] + 0.1, rightHand[2]], { scale: 1.2 });
      // Evin her yanından yükselen büyük yeşil artılar + yerde parlayan halka
      const ring = 0.85 + Math.sin(u * Math.PI * 4) * 0.08;
      fx('healRing', healRing, [target.home[0], 0.07, target.home[2]], { rotY: 0, scale: ring * Math.min(1, u * 4) });
      for (let i = 0; i < 16; i++) {
        const k = (u * 1.3 + i / 16) % 1, a = i * 2.4;
        fx(`plus${i}`, plus, [target.home[0] + Math.sin(a) * 1.5, 0.5 + k * 3.4, target.home[2] + Math.cos(a) * 1.5],
          { rotY: a, scale: (1.5 + (i % 3) * 0.35) * Math.sin(k * Math.PI) + 0.05 });
      }
    } else if (go.deed === 'guard') {
      fx('shield', shieldParts, fwd(0.55, 1.05), { rotY, scale: pop * 0.95 });
      fx('spear', spear, rightHand, { rotY });
      fx('ward', shieldParts, overDoor, { scale: pop * (0.6 + Math.sin(t * 6) * 0.06) });
    } else if (go.deed === 'block') {
      [-1, 1].forEach((k, i) => {
        const fly = smooth((u - 0.1 - i * 0.28) * 4);
        fx(`plank${i}`, plank, onDoor(0.95 + (1 - fly) * 1.8, 1.45), { rotY: target.rotY, tilt: (1 - fly) * 1.4 }, u > 0.1 + i * 0.28);
        fx(`nail${i}`, knocks, onDoor(1.25, 1.62), { rotY: target.rotY, scale: 1.3 }, fly >= 1 && Math.sin(u * Math.PI * 9 + k) > 0.7);
      });
      fx('hammer', hammer, rightHand, { rotY, tilt: -pose.armR * 0.3 });
      fx('barred', bar, overDoor, { scale: smooth((u - 0.6) * 4) * 0.6 }, u > 0.6);
    } else if (go.deed === 'bomb') {
      // Bomba elinden kapının önüne, yere bırakılır; kıvılcımlı fitil yanar.
      const rest: Vec3 = [to[0], 0.42, to[2]];
      const lay = smooth(u * 2.2);
      const set: Vec3 = [rightHand[0] + (rest[0] - rightHand[0]) * lay, rightHand[1] + (rest[1] - rightHand[1]) * lay + Math.sin(lay * Math.PI) * 0.25, rightHand[2] + (rest[2] - rightHand[2]) * lay];
      fx('bomb', bombBall, set, { scale: 1.4 + (u > 0.6 ? Math.sin(t * 24) * 0.05 : 0) });
      for (let i = 0; i < 5; i++) {
        const k = (t * 3 + i / 5) % 1;
        fx(`fuse${i}`, star, [set[0] + Math.sin(i * 2.5) * k * 0.35, set[1] + 0.75 + k * 0.35, set[2] + Math.cos(i * 2.5) * k * 0.35], { scale: (1 - k) * 0.9 }, u > 0.45);
      }
    } else if (go.deed === 'trap') {
      for (let i = 0; i < 4; i++) fx(`set${i}`, star, [to[0] + Math.sin(t * 5 + i * 1.57) * 0.7, 0.3 + (i % 2) * 0.2, to[2] + Math.cos(t * 5 + i * 1.57) * 0.7], { scale: 0.8 }, u > 0.4);
    } else if (go.deed === 'knife') {
      fx('blade', blade, [rightHand[0], rightHand[1] + 0.25, rightHand[2]], { rotY, tilt: pose.armR < -1.5 ? -0.5 : 1.9 });
      fx('slash', slash, [to[0] + 0.1, 1.3, to[2] + 0.1], { scale: 0.9 + u * 0.4 }, pose.armR > -1.5 && u > 0.2);
    } else {
      for (let i = 0; i < 8; i++) {
        const a = t * 6 + i * 0.785;
        const pos3: Vec3 = [to[0] + Math.sin(a) * 0.9, 1.6 + Math.sin(t * 9 + i) * 0.5, to[2] + Math.cos(a) * 0.9];
        const up = Math.sin(t * 24 + i * 2) > 0;
        fx(`batA${i}`, batUp, pos3, { scale: 1.4 }, up);
        fx(`batB${i}`, batDown, pos3, { scale: 1.4 }, !up);
      }
      for (let i = 0; i < 4; i++) fx(`mist${i}`, smoke, [spot[0] + Math.sin(t * 2 + i * 1.57) * 0.6, 0.25, spot[2] + Math.cos(t * 2 + i * 1.57) * 0.6], { scale: 0.7 * ease });
    }
  }

  // Kapan: kurduğun ya da birinin bastığı kapıda durur; basılınca sıçrar.
  const snares = new Map<string, number[]>();
  steps.forEach((s, i) => {
    if (s.t === 'visitor' && s.does === 'trapped') snares.set(s.house, [...(snares.get(s.house) ?? []), starts[i] + walk]);
  });
  if (go && go.t === 'go' && (go.deed === 'trap' || go.caught) && !snares.has(go.house)) snares.set(go.house, []);
  for (const [id, snaps] of snares) {
    const door = house(id).door;
    const own = go && go.t === 'go' && go.house === id;
    const from = !own ? 0 : go.caught ? walk : walk + act * 0.4;
    const hits = own && go.caught ? [walk, ...snaps] : snaps;
    const snap = hits.reduce((s, at0) => Math.max(s, t >= at0 && t < at0 + 0.6 ? Math.sin(((t - at0) / 0.6) * Math.PI) : 0), 0);
    rigs.push(rig(`fx-snare-${id}`, snare, [door[0], snap * 0.45, door[2]], { visible: t >= from, scale: 1.2 + snap * 0.5 }));
  }

  let n = 0;
  steps.forEach((s, i) => {
    if (s.t !== 'visitor') return;
    const j = n++;
    const door = house(s.house).door;
    const side = [-1.14,-.38,.38,1.14][j % 4];
    const stand: Vec3 = [door[0] + side, 0, door[2] - side];

    const lt = t - starts[i];
    const back = clamp((lt - walk - act) / walk);
    const moving = lt < walk || (back > 0 && back < 1);
    const progress=clamp(lt/walk)-back;
    const pathPoint=along(aroundHall(PLAZA,door),progress);
    const p:Vec3=[pathPoint.pos[0]+side,0,pathPoint.pos[2]-side];
    const acting = lt >= walk && lt < walk + act;
    const shake = acting && s.does === 'trapped' ? Math.sin(t * 40) * 0.09 : 0;
    const dir = back > 0 ? -1 : 1;
    const pose: Pose = moving ? stride(t * 10 + j)
      : !acting ? STILL
      : s.does === 'trapped' ? { legL: 0.2, legR: -0.2, armL: -2.5 + Math.sin(t * 22) * 0.5, armR: -2.5 - Math.sin(t * 19) * 0.5 }
      : s.does === 'walk' ? { legL: 0, legR: 0, armL: 0, armR: -1.45 + Math.sin(t * 14) * 0.35 }
      : { legL: 0, legR: 0, armL: -2.2, armR: -2.2 + Math.sin(t * 12) * 0.3 };
    rigs.push(...figure(`ghost${i}`, m.shadowFigure(), [p[0] + shake, moving ? bob(t * 10 + j) : 0, p[2]],
      pathPoint.rotY+(dir<0?Math.PI:0), pose, { visible: lt >= 0 && lt < walk * 2 + act, scale: 1.05 }),
    blob(`ghost${i}`, p, lt >= 0 && lt < walk * 2 + act));
    if (s.does === 'attack') {
      for (let b = 0; b < 5; b++) {
        const a = t * 6 + b * 1.256;
        const pos3: Vec3 = [stand[0] + Math.sin(a) * 0.8, 1.8 + Math.sin(t * 9 + b) * 0.4, stand[2] + Math.cos(a) * 0.8];
        const up = Math.sin(t * 24 + b * 2) > 0;
        rigs.push(rig(`atk${i}a${b}`, batUp, pos3, { visible: acting && up, rotY: Math.PI / 4, scale: 1.3 }));
        rigs.push(rig(`atk${i}b${b}`, batDown, pos3, { visible: acting && !up, rotY: Math.PI / 4, scale: 1.3 }));
      }
    }
    if (s.does === 'block') rigs.push(rig(`lock${i}`, bar, [stand[0], 2.3, stand[2]], { visible: acting, rotY: Math.PI / 4, scale: 0.75 }));
  });

  // Kamera: önce seni izler, sonra kapıya gelenlere döner; başta yaklaşır, sonda uzaklaşır.
  const first = steps.find((s) => s.t === 'visitor');
  if (first) {
    const door = house(first.house).door;
    focus = focus ? mix(focus, door, smooth((t - goEnd) / 0.9)) : door;
  }
  const impact = steps.reduce((peak,s,i)=>{
    if(s.t!=='visitor' || s.does!=='attack') return peak;
    const u = (t-starts[i]-walk)/act;
    return Math.max(peak,u>0 && u<1 ? Math.sin(u*Math.PI) : 0);
  },0);
  const z = smooth(t / 0.9) * (1 - smooth((t - (total - 0.8)) / 0.8));
  const target: Vec3 = focus ? [focus[0] * z, 0, focus[2] * z] : [0, 0, 0];

  return {
    ...base, rigs, labels: [],
    camera: { ...base.camera, target, width: 26 - (15.5+impact*1.6) * z, height: 16.8 - (10+impact) * z },
  };
}

