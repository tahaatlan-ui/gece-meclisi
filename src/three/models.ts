// Tüm modeller kodla kurulur (özgün tasarım). Bu dosya three.js'e bağlı değildir.
import type { CharacterId } from '../game/characters';

export type Vec3 = [number, number, number];

export interface Part {
  shape: 'box' | 'cone' | 'cyl' | 'taper' | 'ball' | 'gable' | 'quad';
  /** box/gable: [en, boy, derinlik] · cone/cyl: [yarıçap, boy, kenar] · taper: [üst r, alt r, boy, kenar] · ball: [yarıçap, dilim] */
  size: number[];
  pos: Vec3;
  rot?: Vec3;
  color: string;
  /** shape 'quad' için dört köşe. */
  points?: Vec3[];
  /** shape 'quad' için köşe başına renk (yumuşak geçiş). */
  colors?: string[];
  /** Işıktan etkilenmez (pencere, alev). */
  glow?: boolean;
}

export const box = (size: Vec3, pos: Vec3, color: string, rot?: Vec3, glow?: boolean): Part => ({ shape: 'box', size, pos, color, rot, glow });
export const cone = (r: number, h: number, pos: Vec3, color: string, sides = 7, rot?: Vec3, glow?: boolean): Part => ({ shape: 'cone', size: [r, h, sides], pos, color, rot, glow });
export const cyl = (r: number, h: number, pos: Vec3, color: string, sides = 8, rot?: Vec3, glow?: boolean): Part => ({ shape: 'cyl', size: [r, h, sides], pos, color, rot, glow });
export const taper = (top: number, bottom: number, h: number, pos: Vec3, color: string, sides = 8, rot?: Vec3): Part => ({ shape: 'taper', size: [top, bottom, h, sides], pos, color, rot });
export const ball = (r: number, pos: Vec3, color: string, segments = 8, glow?: boolean): Part => ({ shape: 'ball', size: [r, segments], pos, color, glow });
export const gable = (size: Vec3, pos: Vec3, color: string, rot?: Vec3): Part => ({ shape: 'gable', size, pos, color, rot });

export const quad = (points: Vec3[], color: string, glow?: boolean): Part => ({ shape: 'quad', size: [1, 1, 1], pos: [0, 0, 0], points, color, glow });

export const shade = (hex: string, k: number) =>
  '#' + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');

export interface Palette {
  sky: string; dark: boolean; window: string;
}
/** Telefonun temasına göre: aydınlıkta güneşli gün, karanlıkta ay ışığı. */
export function palette(isDark: boolean): Palette {
  return isDark ? { sky: '#140d1e', dark: true, window: '#ffcf5e' } : { sky: '#8d6f8e', dark: false, window: '#ffd27a' };
}

const WOOD = '#9a6236';
const DARK_WOOD = '#6d4226';
const STONE = '#b4b1ab';
const PLASTER = '#f0dcb0';
const IRON = '#565b69';
const GOLD = '#f2c23e';
const SKIN = '#f0b98e';
const BOOT = '#4a2f22';
/** Bilinmeyen kişi: her zaman aynı gri, yüzsüz ve aksesuarsız. */
export const SHADOW_GRAY = '#8b8d97';

// ---- Karakterler ----

const hood = (color: string): Part[] => [
  taper(0.06, 0.2, 0.28, [0, 1.71, -0.07], color, 8, [-0.25, 0, 0]),
  box([0.34, 0.3, 0.1], [0, 1.47, -0.16], color),
  box([0.08, 0.28, 0.22], [-0.18, 1.48, -0.02], color), box([0.08, 0.28, 0.22], [0.18, 1.48, -0.02], color),
  box([0.34, 0.06, 0.1], [0, 1.66, 0.04], color),
];
const hat = (color: string, brim: number, crown: number, band: string): Part[] => [
  cyl(brim, 0.045, [0, 1.65, -0.02], color, 12, [-0.15, 0, 0]),
  taper(0.13, 0.17, crown, [0, 1.66 + crown / 2, -0.04], color, 10, [-0.15, 0, 0]),
  cyl(0.175, 0.05, [0, 1.69, -0.03], band, 10, [-0.15, 0, 0]),
];

interface Style { color: string; hair: string; beard?: boolean; extra: Part[] }
const STYLES: Record<CharacterId, Style> = {
  ilgaz: { color: '#f0a328', hair: '#5a3b22', beard: true, extra: [...hat('#6b4327', 0.3, 0.2, GOLD), cyl(0.014, 0.22, [0.45, 0.86, 0.1], IRON), box([0.18, 0.2, 0.18], [0.45, 0.66, 0.1], IRON), box([0.12, 0.14, 0.2], [0.45, 0.66, 0.1], '#ffe07a', undefined, true), cone(0.14, 0.09, [0.45, 0.8, 0.1], IRON, 4)] },
  nesrin: { color: '#4fae54', hair: '#7a3d20', extra: [...hood('#2f8440'), taper(0.19, 0.13, 0.22, [0.47, 0.66, 0.08], '#b07a38'), ball(0.08, [0.42, 0.8, 0.08], '#5fc04a', 6), ball(0.07, [0.53, 0.8, 0.1], '#e05a8a', 6)] },
  boran: { color: '#e0602a', hair: '#2e2522', beard: true, extra: [box([0.36, 0.62, 0.05], [0, 0.76, 0.31], '#7a4a2a'), cyl(0.035, 0.8, [0.47, 0.64, 0.06], DARK_WOOD), box([0.38, 0.22, 0.22], [0.47, 1.08, 0.06], IRON), box([0.4, 0.06, 0.24], [0.47, 1.08, 0.06], GOLD)] },
  mina: { color: '#a8499c', hair: '#2b1b2e', extra: [...hood('#7c2f78'), ball(0.06, [0, 1.24, 0.27], GOLD, 6), box([0.035, 0.34, 0.025], [-0.4, 0.62, 0.16], '#d9dde8', [0, 0, 0.3]), box([0.035, 0.34, 0.025], [-0.4, 0.62, 0.16], '#d9dde8', [0, 0, -0.3])] },
  sarp: { color: '#e8e2d2', hair: '#8a7a62', beard: true, extra: [cyl(0.19, 0.09, [0, 1.68, -0.02], '#7b6f5f', 10), box([0.24, 0.035, 0.14], [0, 1.66, 0.18], '#7b6f5f'), box([0.36, 0.4, 0.3], [0, 1.06, -0.36], '#d8c49a', [0.2, 0, 0]), box([0.38, 0.06, 0.32], [0, 1.22, -0.39], DARK_WOOD, [0.2, 0, 0])] },
  efsun: { color: '#d8823c', hair: '#c9542a', extra: [...hood('#9a5424'), taper(0.06, 0.17, 0.24, [0.45, 0.66, 0.08], GOLD, 10), cyl(0.025, 0.16, [0.45, 0.85, 0.08], DARK_WOOD), ball(0.05, [0.45, 0.52, 0.08], IRON, 6)] },
  deniz: { color: '#3567c4', hair: '#1f1a18', beard: true, extra: [...hat('#24437f', 0.27, 0.16, '#f0ead8'), cyl(0.035, 1.8, [0.5, 0.92, 0], WOOD), box([0.22, 0.46, 0.05], [0.5, 1.92, 0], WOOD), box([0.23, 0.05, 0.06], [0.5, 1.95, 0], '#d8423a')] },
  tuna: { color: '#f5cf2e', hair: '#6a4522', extra: [...hat('#f2dd8a', 0.44, 0.19, '#3a2a20'), taper(0.3, 0.26, 0.26, [0, 1.48, -0.04], '#f4f0dc', 12), box([0.14, 0.18, 0.12], [-0.45, 0.66, 0.1], '#e8a020')] },
  lal: { color: '#c8283f', hair: '#1c1418', extra: [...hood('#8c1830'), cone(0.07, 0.56, [0.46, 0.98, 0.08], '#f6f3ea', 4, [0, 0, -0.45]), box([0.2, 0.26, 0.09], [0.4, 0.72, 0.12], '#3a2b4a'), box([0.04, 0.26, 0.1], [0.3, 0.72, 0.12], GOLD)] },
  yaman: { color: '#8a6438', hair: '#3b2a1c', beard: true, extra: [...hat('#5b4028', 0.34, 0.17, '#b23a2a'), taper(0.16, 0.42, 0.5, [0, 1.04, -0.06], '#e4ddcc', 9), cyl(0.035, 1.8, [0.5, 0.9, 0.06], DARK_WOOD), box([0.26, 0.07, 0.07], [0.4, 1.82, 0.06], DARK_WOOD)] },
  ayaz: { color: '#4fc0d8', hair: '#d9d4c8', extra: [...hat('#2d7488', 0.26, 0.26, GOLD), box([0.13, 0.1, 0.02], [-0.08, 1.5, 0.185], '#e8fbff', undefined, true), box([0.13, 0.1, 0.02], [0.08, 1.5, 0.185], '#e8fbff', undefined, true), box([0.24, 0.32, 0.04], [-0.45, 0.72, 0.1], '#a8e4f4'), box([0.28, 0.04, 0.05], [-0.45, 0.9, 0.1], GOLD)] },
  gunes: { color: '#e2604a', hair: '#8a4a22', extra: [...hood('#f4eee0'), box([0.36, 0.6, 0.05], [0, 0.74, 0.32], '#f8f2e6'), cyl(0.1, 0.5, [-0.42, 0.72, 0.2], '#d99a48', 8, [0, 0, 1.3]), box([0.04, 0.12, 0.02], [-0.42, 0.75, 0.3], '#f0c070')] },
};

function body(s: { color: string; skin: string; trim: string; boot: string; belt: string; buckle: string }): Part[] {
  const { color, skin, trim, boot, belt, buckle } = s;
  return [
    box([0.18, 0.18, 0.28], [-0.14, 0.09, 0.03], boot), box([0.18, 0.18, 0.28], [0.14, 0.09, 0.03], boot),
    box([0.14, 0.26, 0.15], [-0.13, 0.3, 0], trim), box([0.14, 0.26, 0.15], [0.13, 0.3, 0], trim),
    taper(0.23, 0.36, 0.8, [0, 0.8, 0], color, 10),
    taper(0.37, 0.37, 0.07, [0, 0.45, 0], trim, 10),
    taper(0.11, 0.33, 0.2, [0, 1.24, 0], trim, 10),
    cyl(0.29, 0.09, [0, 0.86, 0], belt, 10), box([0.11, 0.1, 0.04], [0, 0.86, 0.29], buckle),
    ball(0.12, [-0.3, 1.14, 0], trim, 8), ball(0.12, [0.3, 1.14, 0], trim, 8),
    box([0.12, 0.46, 0.14], [-0.34, 0.91, 0], color, [0, 0, -0.22]), box([0.12, 0.46, 0.14], [0.34, 0.91, 0], color, [0, 0, 0.22]),
    ball(0.085, [-0.4, 0.66, 0], skin, 8), ball(0.085, [0.4, 0.66, 0], skin, 8),
    ball(0.18, [0, 1.47, 0.01], skin, 10),
  ];
}

const cache = new Map<string, Part[]>();
/** Aynı model için hep aynı diziyi döndürür. */
const once = (key: string, build: () => Part[]): Part[] => {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key)!;
};

export const character = (id: CharacterId): Part[] => once(`c:${id}`, () => {
  const s = STYLES[id];
  return [
    ...body({ color: s.color, skin: SKIN, trim: shade(s.color, 0.68), boot: BOOT, belt: DARK_WOOD, buckle: GOLD }),
    box([0.055, 0.04, 0.02], [-0.065, 1.49, 0.185], '#2a1c18'), box([0.055, 0.04, 0.02], [0.065, 1.49, 0.185], '#2a1c18'),
    box([0.08, 0.025, 0.02], [-0.065, 1.54, 0.18], s.hair), box([0.08, 0.025, 0.02], [0.065, 1.54, 0.18], s.hair),
    ball(0.04, [0, 1.44, 0.19], shade(SKIN, 0.9), 6),
    ball(0.17, [0, 1.52, -0.07], s.hair, 8),
    ...(s.beard ? [ball(0.11, [0, 1.35, 0.1], s.hair, 8), box([0.17, 0.035, 0.03], [0, 1.4, 0.19], s.hair)] : [box([0.07, 0.015, 0.02], [0, 1.39, 0.175], '#b35a50')]),
    ...s.extra,
  ];
});

export const shadow = (): Part[] => once('shadow', () => {
  const dark = shade(SHADOW_GRAY, 0.72);
  return [...body({ color: SHADOW_GRAY, skin: shade(SHADOW_GRAY, 0.55), trim: dark, boot: dark, belt: dark, buckle: dark }), ...hood(dark)];
});
export const characterColor = (id: CharacterId) => STYLES[id].color;

// ---- Binalar ----

const flowers = (x: number, y: number, z: number): Part[] =>
  ['#ff6f91', '#ffe066', '#ffffff', '#b98cff'].map((c, i) => ball(0.055, [x - 0.18 + i * 0.12, y + (i % 2) * 0.03, z], c, 5));

const windowAt = (x: number, y: number, z: number, glass: string, lit: boolean): Part[] => [
  box([0.44, 0.48, 0.06], [x, y, z], DARK_WOOD),
  box([0.32, 0.36, 0.08], [x, y, z + 0.005], glass, undefined, lit),
  box([0.03, 0.36, 0.02], [x, y, z + 0.055], DARK_WOOD), box([0.32, 0.03, 0.02], [x, y, z + 0.055], DARK_WOOD),
  box([0.13, 0.46, 0.05], [x - 0.3, y, z + 0.01], '#3f8f7a'), box([0.13, 0.46, 0.05], [x + 0.3, y, z + 0.01], '#3f8f7a'),
  box([0.5, 0.11, 0.14], [x, y - 0.31, z + 0.05], WOOD), ...flowers(x, y - 0.22, z + 0.08),
];

// Kıvrık saçaklı dik çatı: (yarı genişlik, yükseklik) kesiti. Altta yayılır, üstte dikleşir.
const PROFILE: [number, number][] = [[1, 0], [0.82, 0.08], [0.62, 0.25], [0.44, 0.47], [0.28, 0.68], [0.14, 0.86], [0, 1]];

/**
 * Mahyası z ekseninde uzanan çatı. `front` doluysa o uca ahşap üçgen duvar kapanır.
 * Her dilim bir kiremit sırası gibi iki tonlu çizilir.
 */
function roof(o: { x?: number; z: number; y: number; half: number; rise: number; length: number; color: string; turn?: boolean; wall: string }): Part[] {
  const { x = 0, z, y, half, rise, length, color, turn, wall } = o;
  const P = (px: number, py: number, pz: number): Vec3 => (turn ? [x + pz, py, z - px] : [x + px, py, z + pz]);
  const parts: Part[] = [];
  const end = length / 2;
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [w0, h0] = PROFILE[i], [w1, h1] = PROFILE[i + 1];
    for (const s of [-1, 1]) {
      const mid = (w0 + w1) / 2, hm = (h0 + h1) / 2;
      // Alt şerit koyu (sıranın gölgesi), üst şerit açık.
      const rows: [number, number, number, number, number][] = [[w0, h0, mid, hm, 0.88], [mid, hm, w1, h1, 1.03]];
      for (const [a, ha, b, hb, k] of rows) {
        parts.push(quad([P(s * a * half, y + ha * rise, -end), P(s * a * half, y + ha * rise, end), P(s * b * half, y + hb * rise, end), P(s * b * half, y + hb * rise, -end)], shade(color, k)));
      }
      for (const e of [-end, end]) {
        // Saçak tahtası ve üçgen duvar.
        parts.push(quad([P(s * w0 * half, y + h0 * rise, e * 1.015), P(s * w1 * half, y + h1 * rise, e * 1.015), P(s * w1 * half, y + h1 * rise + 0.11, e * 1.015), P(s * w0 * half, y + h0 * rise + 0.11, e * 1.015)], '#b9773c'));
        parts.push(quad([P(s * w0 * half * 0.9, y + h0 * rise, e * 0.93), P(s * w1 * half * 0.9, y + h1 * rise, e * 0.93), P(0, y + h1 * rise, e * 0.93), P(0, y + h0 * rise, e * 0.93)], wall));
      }
    }
  }
  // Mahya ve uçlarda yukarı kıvrılan boynuzlar.
  parts.push(box(turn ? [length + 0.16, 0.13, 0.15] : [0.15, 0.13, length + 0.16], P(0, y + rise + 0.02, 0), '#8a5530'));
  for (const e of [-end, end]) {
    parts.push(cone(0.09, 0.42, P(0, y + rise + 0.2, e), '#c58a48', 5, turn ? [0, 0, e > 0 ? -0.55 : 0.55] : [e > 0 ? 0.55 : -0.55, 0, 0]));
  }
  return parts;
}

const planks = (w: number, h: number, y: number, z: number, tone: string): Part[] =>
  Array.from({ length: Math.round(w / 0.19) }, (_, i) => box([0.17, h, 0.05], [-w / 2 + 0.1 + i * 0.19, y, z], shade(tone, i % 3 === 0 ? 0.92 : i % 3 === 1 ? 1 : 0.96)));

const litWindow = (x: number, y: number, z: number, w: number, h: number, glass: string): Part[] => [
  box([w + 0.14, h + 0.14, 0.05], [x, y, z], '#5a3320'),
  box([w, h, 0.07], [x, y, z + 0.01], glass, undefined, true),
  box([0.035, h, 0.02], [x, y, z + 0.055], '#6b3f24'), box([w, 0.035, 0.02], [x, y, z + 0.055], '#6b3f24'),
  box([w + 0.24, 0.07, 0.13], [x, y - h / 2 - 0.09, z + 0.04], '#a56a36'),
];

const rocks = (w: number, d: number): Part[] => {
  const out: Part[] = [];
  const tones = ['#9a8a80', '#83756f', '#ab9b8c'];
  for (let i = 0; i <= 8; i++) {
    out.push(ball(0.17 + (i % 3) * 0.03, [-w / 2 + (i * w) / 8, 0.12, d / 2], tones[i % 3], 6));
    out.push(ball(0.17 + ((i + 1) % 3) * 0.03, [w / 2, 0.12, -d / 2 + (i * d) / 8], tones[(i + 1) % 3], 6));
  }
  return out;
};

/** Kapısı +z yönüne bakan ev. Sancak sahibinin rengidir; çatı tonu evden eve değişir. */
export const house = (p: Palette, color: string, style = 0): Part[] => once(`h:${p.dark}:${color}:${style}`, () => {
  const roofColor = ['#68392a', '#5a3026', '#2b4d63', '#713f27', '#4e2d3a', '#2e3f60'][style % 6];
  const wood = '#94552f';
  const tall = style % 3 === 1 ? 0.3 : 0;
  return [
    box([2.2, 0.34, 1.9], [0, 0.17, 0], '#8b7a70'), ...rocks(2.3, 2),
    box([1.9, 1.2 + tall, 1.65], [0, 0.94 + tall / 2, 0], wood),
    ...planks(1.9, 1.2 + tall, 0.94 + tall / 2, 0.84, wood),
    ...[[-0.96, 0.84], [0.96, 0.84], [0.96, -0.84]].map(([x, z]) => box([0.15, 1.3 + tall, 0.15], [x, 0.96 + tall / 2, z], '#59321f')),
    box([2.04, 0.11, 1.78], [0, 1.53 + tall, 0], '#59321f'),
    // Ana çatı (mahya sağdan sola) ve kapının üstünde öne bakan ikinci çatı.
    ...roof({ z: 0, y: 1.55 + tall, half: 1.34, rise: 1.45, length: 2.25, color: roofColor, turn: true, wall: wood }),
    ...roof({ x: -0.22, z: 0.55, y: 1.5 + tall, half: 0.92, rise: 1.2, length: 1.35, color: roofColor, wall: wood }),
    ...litWindow(-0.22, 1.98 + tall, 1.2, 0.34, 0.34, p.window),
    // Kapı, basamaklar, sundurma direkleri
    box([0.54, 0.88, 0.07], [-0.22, 0.78, 0.88], '#4a2a1a'), box([0.4, 0.8, 0.09], [-0.22, 0.74, 0.89], '#a9672f'), ball(0.035, [-0.1, 0.74, 0.95], '#ffd66b', 5),
    box([0.78, 0.13, 0.3], [-0.22, 0.27, 1.08], '#b58a5a'), box([0.92, 0.11, 0.3], [-0.22, 0.14, 1.3], '#9d744a'), box([1.04, 0.09, 0.26], [-0.22, 0.045, 1.5], '#86633f'),
    ...[-0.68, 0.24].flatMap((x) => [box([0.09, 0.95, 0.09], [x, 0.78, 1.2], '#59321f'), box([0.13, 0.15, 0.13], [x, 1.14, 1.27], '#ffdf7a', undefined, true)]),
    ...litWindow(0.55, 1.0, 0.89, 0.46, 0.5, p.window), ...litWindow(-0.74, 1.0, 0.89, 0.18, 0.46, p.window),
    // Yan duvar pencereleri
    ...[-1, 1].flatMap((k) => [
      box([0.06, 0.6, 0.64], [k * 0.97, 1.0, 0.02], '#5a3320'), box([0.08, 0.46, 0.5], [k * 0.98, 1.0, 0.02], p.window, undefined, true), box([0.1, 0.46, 0.035], [k * 0.98, 1.0, 0.02], '#6b3f24'),
    ]),
    // Baca
    box([0.36, 1.5 + tall, 0.36], [0.66, 2.1 + tall / 2, -0.55], '#8b7a70'), box([0.47, 0.11, 0.47], [0.66, 2.9 + tall, -0.55], '#a99a8c'), box([0.22, 0.12, 0.22], [0.66, 3.0 + tall, -0.55], '#2f2624'),
    // Fıçı, sandıklar, odunlar, çalı
    taper(0.17, 0.17, 0.44, [1.22, 0.22, 0.62], '#9a6236', 10), cyl(0.188, 0.045, [1.22, 0.12, 0.62], '#4a4650', 10), cyl(0.188, 0.045, [1.22, 0.33, 0.62], '#4a4650', 10),
    box([0.32, 0.3, 0.32], [0.72, 0.15, 1.22], '#b98245', [0, 0.3, 0]), box([0.22, 0.2, 0.22], [0.74, 0.4, 1.2], '#a06c38', [0, -0.3, 0]),
    ...[0, 1, 2, 3, 4].map((i) => cyl(0.085, 0.5, [-1.22, 0.09 + (i > 2 ? 0.15 : 0), -0.5 + (i > 2 ? (i - 3) * 0.17 + 0.085 : i * 0.17)], i % 2 ? '#8a5630' : '#b37a45', 7, [0, 0, Math.PI / 2])),
    ball(0.22, [-1.15, 0.2, 0.75], '#4f7a2e', 6), ball(0.15, [-0.95, 0.14, 0.98], '#5f8c34', 6),
    // Sancak
    cyl(0.035, 2.0, [-1.3, 1.0, 1.12], '#59321f', 6), ball(0.07, [-1.3, 2.03, 1.12], '#ffd66b', 6),
    box([0.5, 0.56, 0.045], [-1.03, 1.7, 1.12], color), box([0.5, 0.09, 0.055], [-1.03, 1.86, 1.12], '#ffe9b0'),
  ];
});

/** Köyün ortasındaki meclis binası. */
export const hall = (p: Palette): Part[] => once(`hall:${p.dark}`, () => {
  const wood = '#8a4c2b', tile = '#5b2d23';
  return [
    box([4.0, 0.45, 2.7], [0, 0.22, 0], '#877569'), ...rocks(4.1, 2.8),
    box([3.5, 1.5, 2.2], [0, 1.2, 0], wood), ...planks(3.5, 1.5, 1.2, 1.12, wood),
    ...[-1.75, -0.62, 0.62, 1.75].map((x) => box([0.17, 1.6, 0.17], [x, 1.22, 1.15], '#502c1c')),
    box([3.68, 0.13, 2.36], [0, 1.97, 0], '#502c1c'),
    ...roof({ z: 0, y: 2.0, half: 1.75, rise: 1.75, length: 3.9, color: tile, turn: true, wall: wood }),
    ...roof({ z: 0.75, y: 1.95, half: 1.25, rise: 1.65, length: 1.7, color: tile, wall: wood }),
    ...litWindow(0, 2.6, 1.62, 0.6, 0.55, p.window),
    box([0.96, 1.25, 0.08], [0, 1.02, 1.16], '#43261a'), box([0.38, 1.12, 0.1], [-0.21, 0.98, 1.17], '#a9672f'), box([0.38, 1.12, 0.1], [0.21, 0.98, 1.17], '#a9672f'),
    box([1.5, 0.16, 0.4], [0, 0.37, 1.45], '#b58a5a'), box([1.8, 0.13, 0.4], [0, 0.2, 1.75], '#9d744a'), box([2.1, 0.1, 0.35], [0, 0.06, 2.02], '#86633f'),
    ...[-1.18, 1.18].flatMap((x) => litWindow(x, 1.25, 1.18, 0.52, 0.66, p.window)),
    box([0.1, 0.62, 0.66], [1.77, 1.2, 0], p.window, undefined, true), box([0.12, 0.62, 0.05], [1.77, 1.2, 0], '#502c1c'),
    ...[-1.5, 1.5].flatMap((x) => [box([0.45, 2.3, 0.45], [x, 2.9, -0.75], '#877569'), box([0.6, 0.14, 0.6], [x, 4.1, -0.75], '#a99a8c'), box([0.28, 0.15, 0.28], [x, 4.22, -0.75], '#2f2624')]),
  ];
});

// ---- Doğa ve köy eşyaları ----

export const pine = (tone: number): Part[] => once(`pine:${tone}`, () => {
  const c = ['#2f7a34', '#3b8d3a', '#276a39'][tone];
  return [
    cyl(0.14, 0.5, [0, 0.25, 0], DARK_WOOD, 6),
    taper(0.2, 0.82, 0.9, [0, 0.88, 0], shade(c, 0.88), 9), taper(0.15, 0.66, 0.85, [0, 1.45, 0], c, 9),
    taper(0.05, 0.46, 0.85, [0, 2.02, 0], shade(c, 1.12), 9),
  ];
});
export const oak = (tone: number): Part[] => once(`oak:${tone}`, () => {
  const c = ['#4f9c34', '#6cb03a', '#3f8c40'][tone];
  return [
    cyl(0.17, 0.9, [0, 0.45, 0], WOOD, 6),
    ball(0.66, [0, 1.3, 0], c, 7), ball(0.48, [0.42, 1.12, 0.2], shade(c, 0.86), 6),
    ball(0.45, [-0.36, 1.2, 0.3], shade(c, 1.08), 6), ball(0.4, [0.02, 1.82, 0], shade(c, 1.2), 6),
  ];
});
export const bush = (): Part[] => once('bush', () => [
  ball(0.32, [0, 0.2, 0], '#4a9a36', 7), ball(0.24, [0.27, 0.15, 0.08], '#5cae3c', 6), ball(0.22, [-0.24, 0.14, 0.05], '#3f862f', 6),
  ball(0.05, [0.08, 0.5, 0.1], '#e8435a', 5), ball(0.05, [-0.18, 0.34, 0.15], '#e8435a', 5),
]);
export const rock = (): Part[] => once('rock', () => [
  ball(0.34, [0, 0.14, 0], '#9d9b97', 6), ball(0.22, [0.32, 0.08, 0.12], '#b6b3ad', 5), ball(0.14, [-0.3, 0.06, 0.18], '#85837f', 5),
]);
export const flowerPatch = (): Part[] => once('flowers', () => Array.from({ length: 9 }, (_, i) => {
  const a = i * 2.4, r = 0.1 + (i % 4) * 0.12;
  return ball(0.065, [Math.sin(a) * r, 0.08, Math.cos(a) * r], ['#ff6f91', '#ffe066', '#ffffff', '#b98cff'][i % 4], 5);
}));
export const stump = (): Part[] => once('stump', () => [
  cyl(0.27, 0.3, [0, 0.15, 0], WOOD, 9), cyl(0.21, 0.02, [0, 0.31, 0], '#e0b276', 9), cyl(0.09, 0.025, [0, 0.315, 0], '#b98245', 8),
]);
export const fence = (): Part[] => once('fence', () => [
  ...[-0.6, 0, 0.6].flatMap((x) => [box([0.11, 0.55, 0.11], [x, 0.27, 0], WOOD), cone(0.09, 0.12, [x, 0.6, 0], DARK_WOOD, 4)]),
  box([1.3, 0.08, 0.05], [0, 0.4, 0], '#b37a45'), box([1.3, 0.08, 0.05], [0, 0.2, 0], '#b37a45'),
]);
export const hay = (): Part[] => once('hay', () => [
  cyl(0.36, 0.55, [0, 0.36, 0], '#e8bc44', 12, [0, 0, Math.PI / 2]), cyl(0.37, 0.07, [-0.14, 0.36, 0], '#a9742c', 12, [0, 0, Math.PI / 2]),
  cyl(0.37, 0.07, [0.14, 0.36, 0], '#a9742c', 12, [0, 0, Math.PI / 2]), box([0.5, 0.08, 0.4], [0.1, 0.04, 0.35], '#f0cf62', [0, 0.5, 0]),
]);
export const stall = (): Part[] => once('stall', () => [
  box([1.5, 0.55, 0.6], [0, 0.28, 0], WOOD), box([1.6, 0.08, 0.72], [0, 0.6, 0], '#b37a45'),
  ...[-0.72, 0.72].map((x) => cyl(0.045, 1.5, [x, 0.75, -0.3], DARK_WOOD, 6)),
  ...Array.from({ length: 6 }, (_, i) => box([0.29, 0.07, 1.0], [-0.72 + i * 0.29, 1.56, 0], i % 2 ? '#fff0d8' : '#d8483a', [0.25, 0, 0])),
  ...[-0.45, -0.25, -0.05].map((x) => ball(0.11, [x, 0.74, 0.08], '#e8452f', 6)), ...[0.22, 0.44].map((x) => ball(0.12, [x, 0.74, 0.05], '#f2b02a', 6)),
  box([0.34, 0.3, 0.34], [1.05, 0.15, 0.1], '#b98245'), ball(0.12, [1.05, 0.36, 0.1], '#6cb03a', 6),
]);
export const well = (): Part[] => once('well', () => [
  cyl(0.62, 0.5, [0, 0.25, 0], STONE, 12), cyl(0.68, 0.1, [0, 0.52, 0], '#d0cdc5', 12), cyl(0.46, 0.03, [0, 0.58, 0], '#3b8fc4', 12),
  box([0.1, 1.3, 0.1], [-0.55, 0.9, 0], DARK_WOOD), box([0.1, 1.3, 0.1], [0.55, 0.9, 0], DARK_WOOD), cyl(0.05, 1.1, [0, 1.3, 0], WOOD, 6, [0, 0, Math.PI / 2]),
  cyl(0.012, 0.45, [0.1, 1.07, 0], '#d8c49a', 4), taper(0.13, 0.1, 0.18, [0.1, 0.8, 0], WOOD, 8),
  gable([1.55, 0.5, 1.0], [0, 1.82, 0], '#b8493a'), box([0.1, 0.09, 1.08], [0, 2.09, 0], '#7c2c24'),
]);
export const cart = (): Part[] => once('cart', () => [
  box([1.0, 0.1, 0.62], [0, 0.42, 0], WOOD), box([1.0, 0.24, 0.07], [0, 0.56, 0.3], '#b37a45'), box([1.0, 0.24, 0.07], [0, 0.56, -0.3], '#b37a45'),
  ...[-0.36, 0.36].flatMap((z) => [cyl(0.28, 0.08, [-0.15, 0.28, z], DARK_WOOD, 12, [Math.PI / 2, 0, 0]), cyl(0.07, 0.1, [-0.15, 0.28, z], GOLD, 8, [Math.PI / 2, 0, 0])]),
  cyl(0.03, 0.8, [0.8, 0.36, 0], DARK_WOOD, 6, [0, 0, 1.4]),
  ball(0.2, [-0.2, 0.6, 0], '#d8c49a', 7), ball(0.18, [0.18, 0.58, 0.05], '#c9ae7e', 7),
]);
export const lamp = (p: Palette): Part[] => once(`lamp:${p.dark}`, () => [
  cyl(0.16, 0.14, [0, 0.07, 0], STONE, 8), cyl(0.05, 1.5, [0, 0.8, 0], IRON, 6), box([0.24, 0.28, 0.24], [0, 1.66, 0], p.dark ? '#ffd56a' : '#d8ecf2', undefined, p.dark),
  cone(0.24, 0.18, [0, 1.89, 0], IRON, 4, [0, Math.PI / 4, 0]), ball(0.05, [0, 2.0, 0], GOLD, 5),
]);
export const fireRing = (): Part[] => once('firering', () => [
  ...Array.from({ length: 10 }, (_, i) => box([0.3, 0.2, 0.24], [Math.sin(i * 0.628) * 0.6, 0.1, Math.cos(i * 0.628) * 0.6], i % 2 ? STONE : '#99968f', [0, i * 0.628, 0])),
  cyl(0.09, 0.95, [0, 0.16, 0], DARK_WOOD, 7, [0, 0, Math.PI / 2]), cyl(0.09, 0.95, [0, 0.2, 0], WOOD, 7, [Math.PI / 2, 0, 0]),
]);
export const flames: Part[] = [
  cone(0.3, 0.85, [0, 0.62, 0], '#ff6a1f', 6, undefined, true), cone(0.19, 0.66, [0.14, 0.52, 0.1], '#ffae2e', 6, undefined, true),
  cone(0.12, 0.5, [-0.15, 0.44, -0.06], '#ffe36b', 6, undefined, true),
];
export const grave = (): Part[] => once('grave', () => [
  box([0.62, 0.12, 0.9], [0, 0.06, 0.25], '#8a5a38'), box([0.52, 0.7, 0.18], [0, 0.4, -0.15], '#b4b1ab'),
  cyl(0.26, 0.18, [0, 0.75, -0.15], '#b4b1ab', 12, [Math.PI / 2, 0, 0]), box([0.07, 0.32, 0.03], [0, 0.55, -0.045], '#6d6a66'), box([0.24, 0.07, 0.03], [0, 0.6, -0.045], '#6d6a66'),
  ...flowers(0, 0.16, 0.5),
]);
