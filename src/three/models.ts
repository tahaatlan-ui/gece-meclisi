// Tüm modeller kodla kurulur (özgün tasarım). Bu dosya three.js'e bağlı değildir.
import { DEFAULT_LOOKS, parseLook, type CharacterId, type LookPart } from '../game/characters';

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
  /** Yüzey dokusu (bkz. SURF); yazılmazsa renkten anlaşılır. */
  surf?: number;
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

/** Ekran kartında üretilen yüzey dokuları. */
export const SURF = { none: 0, wood: 1, shingle: 2, stone: 3, ground: 4, leaves: 5 };
export const textured = (surf: number, parts: Part[]): Part[] => parts.map((p) => (p.glow ? p : { ...p, surf }));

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
/** Bilinmeyen kişi: her zaman aynı gri, yüzsüz ve aksesuarsız. */
export const SHADOW_GRAY = '#8b8d97';

// ---- Karakterler ----
// Özelleştirmede gri hiç yoktur: oyunda gri, bilinmeyen kişinin rengidir.

const HAIR = '#6a3d22';
const FACE = 0.19;

const hood = (color: string): Part[] => [
  taper(0.06, 0.2, 0.28, [0, 1.71, -0.07], color, 8, [-0.25, 0, 0]),
  box([0.34, 0.3, 0.1], [0, 1.47, -0.16], color),
  box([0.08, 0.28, 0.22], [-0.18, 1.48, -0.02], color), box([0.08, 0.28, 0.22], [0.18, 1.48, -0.02], color),
  box([0.34, 0.06, 0.1], [0, 1.66, 0.04], color),
];
const brimmed = (color: string, brim: number, crown: number, band: string): Part[] => [
  cyl(brim, 0.045, [0, 1.65, -0.02], color, 12, [-0.15, 0, 0]),
  taper(0.13, 0.17, crown, [0, 1.66 + crown / 2, -0.04], color, 10, [-0.15, 0, 0]),
  cyl(0.175, 0.05, [0, 1.69, -0.03], band, 10, [-0.15, 0, 0]),
];

/** Sıra numarası ağda gider: yeni parça hep sona eklenir (characters.ts sayıları da artar). */
const HATS: (() => Part[])[] = [
  () => [],
  () => brimmed('#6b4327', 0.3, 0.2, GOLD),
  () => brimmed('#f2dd8a', 0.44, 0.17, '#d8423a'),
  () => brimmed('#24437f', 0.25, 0.34, '#c8283f'),
  () => [cyl(0.32, 0.04, [0, 1.65, -0.02], '#5a2d86', 12, [-0.1, 0, 0]), cone(0.19, 0.55, [0, 1.93, -0.05], '#6d37a3', 9, [-0.18, 0, 0]), cyl(0.185, 0.05, [0, 1.69, -0.02], GOLD, 10), ball(0.05, [0, 1.84, 0.12], GOLD, 5, true)],
  () => hood('#b02236'),
  () => hood('#2f8440'),
  () => hood('#2d5fb4'),
  () => [cyl(0.17, 0.09, [0, 1.68, -0.01], GOLD, 10), ...[0, 1, 2, 3, 4].map((i) => cone(0.045, 0.13, [Math.sin(i * 1.257) * 0.14, 1.78, -0.01 + Math.cos(i * 1.257) * 0.14], GOLD, 4)), ball(0.035, [0, 1.69, 0.17], '#e0304a', 6, true)],
  () => [ball(0.19, [0, 1.62, -0.03], '#1f9e9a', 9), cyl(0.19, 0.06, [0, 1.62, -0.02], '#f4f0dc', 12), ball(0.075, [0, 1.85, -0.05], '#f4f0dc', 6)],
  () => [box([0.54, 0.09, 0.26], [0, 1.68, -0.02], '#7a1f33'), taper(0.11, 0.2, 0.18, [0, 1.79, -0.03], '#7a1f33', 8), box([0.56, 0.03, 0.27], [0, 1.73, -0.02], GOLD), ball(0.045, [0, 1.73, 0.14], '#f4f0dc', 6)],
  () => [ball(0.19, [0, 1.6, -0.03], '#b87a2e', 9), cyl(0.2, 0.05, [0, 1.62, -0.02], '#8a521c', 12), ...[-1, 1].map((k) => cone(0.07, 0.3, [k * 0.24, 1.74, -0.03], '#f6e9c6', 7, [0, 0, -k * 0.75]))],
  () => [cyl(0.19, 0.05, [0, 1.66, -0.01], '#3f8c40', 12), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ball(0.052, [Math.sin(i * 0.785) * 0.18, 1.69, -0.01 + Math.cos(i * 0.785) * 0.18], ['#ff6f91', '#ffe066', '#b98cff', '#ff8a3a'][i % 4], 5))],
  () => [cyl(0.17, 0.14, [0, 1.71, -0.02], '#fbf3df', 10), ball(0.15, [-0.08, 1.86, -0.03], '#fbf3df', 7), ball(0.15, [0.09, 1.87, -0.02], '#fbf3df', 7), ball(0.14, [0, 1.94, -0.04], '#fbf3df', 7)],
  () => [-1, 1].flatMap((k) => [cone(0.085, 0.17, [k * 0.12, 1.71, -0.02], '#3f9a46', 4, [0, 0, -k * 0.35]), cone(0.045, 0.1, [k * 0.118, 1.7, 0.03], '#ff9fb4', 4, [0, 0, -k * 0.35])]),
  () => [-1, 1].flatMap((k) => [box([0.1, 0.42, 0.07], [k * 0.11, 1.86, -0.04], '#ffc4d8', [0, 0, -k * 0.2]), box([0.045, 0.3, 0.02], [k * 0.11, 1.86, 0.005], '#f4628c', [0, 0, -k * 0.2])]),
  () => [ball(0.19, [0, 1.56, -0.05], '#3f8c40', 9), ball(0.06, [0.17, 1.55, -0.14], '#3f8c40', 6), box([0.06, 0.16, 0.05], [0.2, 1.46, -0.15], '#3f8c40', [0, 0, 0.5])],
  () => [...[-1, 1].map((k) => cone(0.11, 0.24, [k * 0.11, 1.72, -0.02], '#f0508c', 6, [0, 0, k * 1.57])), ball(0.055, [0, 1.72, -0.02], '#c22e68', 6)],
  () => [ball(0.29, [0, 1.71, -0.03], '#d8342f', 9), cyl(0.29, 0.05, [0, 1.65, -0.03], '#f6e9c6', 14), ...[[-0.17, 1.86, 0.14], [0.19, 1.82, 0.11], [0.02, 1.98, 0.03], [-0.22, 1.82, -0.1]].map((p) => ball(0.055, p as Vec3, '#fbf3df', 5))],
  () => [cone(0.16, 0.42, [0, 1.85, -0.03], '#3f7fe0', 10, [-0.12, 0, 0]), taper(0.085, 0.115, 0.08, [0, 1.8, -0.02], '#ffd23a', 10, [-0.12, 0, 0]), ball(0.055, [0, 2.07, -0.06], '#f0508c', 6)],
];

const eyesOn = (z: number, color = '#2a1c18'): Part[] => [box([0.05, 0.035, 0.02], [-0.065, 1.49, z], color), box([0.05, 0.035, 0.02], [0.065, 1.49, z], color)];
const beard = (color: string): Part[] => [ball(0.12, [0, 1.34, 0.1], color, 8), ball(0.07, [0, 1.24, 0.11], color, 6), box([0.17, 0.035, 0.03], [0, 1.4, FACE + 0.015], color)];

const MASKS: (() => Part[])[] = [
  () => [],
  () => [box([0.3, 0.09, 0.03], [0, 1.49, FACE], '#6d37a3'), ...eyesOn(FACE + 0.02, '#fbf3df')],
  () => [box([0.29, 0.11, 0.03], [0, 1.49, FACE], GOLD), ...eyesOn(FACE + 0.02), cone(0.045, 0.24, [0.15, 1.65, FACE - 0.02], '#d8342f', 4, [0, 0, -0.45]), cone(0.035, 0.2, [0.19, 1.62, FACE - 0.04], '#3f7fe0', 4, [0, 0, -0.8])],
  () => [box([0.1, 0.085, 0.03], [0.065, 1.49, FACE + 0.015], '#4a1c2a'), box([0.37, 0.022, 0.02], [0, 1.53, FACE + 0.005], '#4a1c2a', [0, 0, -0.18])],
  () => [...[-1, 1].flatMap((k) => [box([0.11, 0.015, 0.02], [k * 0.072, 1.535, FACE + 0.02], '#2f6fd8'), box([0.11, 0.015, 0.02], [k * 0.072, 1.445, FACE + 0.02], '#2f6fd8'), box([0.015, 0.1, 0.02], [k * 0.125, 1.49, FACE + 0.02], '#2f6fd8'), box([0.015, 0.1, 0.02], [k * 0.02, 1.49, FACE + 0.02], '#2f6fd8')]), box([0.035, 0.015, 0.02], [0, 1.5, FACE + 0.02], '#2f6fd8')],
  () => [box([0.12, 0.085, 0.03], [-0.072, 1.49, FACE + 0.015], '#14265a'), box([0.12, 0.085, 0.03], [0.072, 1.49, FACE + 0.015], '#14265a'), box([0.3, 0.025, 0.035], [0, 1.535, FACE + 0.015], '#d8342f')],
  () => [ball(0.065, [0, 1.44, FACE + 0.02], '#e8222a', 8)],
  () => [box([0.1, 0.045, 0.04], [-0.055, 1.405, FACE + 0.01], '#7a35b8', [0, 0, 0.35]), box([0.1, 0.045, 0.04], [0.055, 1.405, FACE + 0.01], '#7a35b8', [0, 0, -0.35])],
  () => beard('#6a3d22'),
  () => beard('#c9542a'),
  () => [box([0.33, 0.15, 0.04], [0, 1.39, FACE], '#c8283f'), taper(0.2, 0.17, 0.09, [0, 1.3, 0.02], '#c8283f', 10), box([0.09, 0.22, 0.05], [0.13, 1.18, FACE + 0.05], '#a01c30')],
  () => [box([0.3, 0.17, 0.04], [0, 1.48, FACE], '#e8702a'), box([0.14, 0.09, 0.09], [0, 1.41, FACE + 0.03], '#fbf0d6'), ball(0.03, [0, 1.44, FACE + 0.09], '#3a1c18', 5), ...eyesOn(FACE + 0.025), ...[-1, 1].map((k) => cone(0.06, 0.13, [k * 0.11, 1.62, FACE - 0.02], '#e8702a', 4, [0, 0, -k * 0.3]))],
  () => [box([0.32, 0.19, 0.04], [0, 1.45, FACE], '#5cae3c'), ...[-1, 1].flatMap((k) => [ball(0.065, [k * 0.09, 1.56, FACE], '#5cae3c', 7), ball(0.035, [k * 0.09, 1.57, FACE + 0.055], '#ffe066', 5), ball(0.018, [k * 0.09, 1.57, FACE + 0.085], '#1c2a10', 5)]), box([0.18, 0.02, 0.02], [0, 1.4, FACE + 0.025], '#2f6a24')],
  () => [ball(0.03, [0, 1.445, FACE + 0.015], '#f4628c', 6), ...[-1, 1].flatMap((k) => [box([0.17, 0.012, 0.012], [k * 0.13, 1.43, FACE + 0.015], '#4a2a1a', [0, 0, k * 0.2]), box([0.17, 0.012, 0.012], [k * 0.13, 1.39, FACE + 0.01], '#4a2a1a', [0, 0, -k * 0.2])])],
  // 14-19: renk sıralarını tamamlayan yeni maskeler
  () => [box([0.31, 0.12, 0.03], [0, 1.49, FACE], '#4a9a36'), ...eyesOn(FACE + 0.02, '#fbf3df'), ...[-1, 1].map((k) => cone(0.05, 0.2, [k * 0.2, 1.5, FACE - 0.1], '#4a9a36', 4, [0, 0, -k * 1.2])), ball(0.04, [0, 1.44, FACE + 0.04], '#3a7a2a', 5)],
  () => beard('#4f9c34'),
  () => [box([0.1, 0.085, 0.03], [0.065, 1.49, FACE + 0.015], '#2f6a24'), box([0.37, 0.022, 0.02], [0, 1.53, FACE + 0.005], '#2f6a24', [0, 0, -0.18])],
  () => [box([0.3, 0.1, 0.03], [0, 1.49, FACE], '#8fd4f0'), ...eyesOn(FACE + 0.02, '#1c4a7a'), ...[-0.1, 0, 0.1].map((x) => cone(0.025, 0.1, [x, 1.57, FACE], '#d8f2ff', 4))],
  () => [box([0.33, 0.15, 0.04], [0, 1.39, FACE], '#2f6fd8'), taper(0.2, 0.17, 0.09, [0, 1.3, 0.02], '#2f6fd8', 10), box([0.09, 0.22, 0.05], [0.13, 1.18, FACE + 0.05], '#1f4fa8')],
  () => [box([0.12, 0.085, 0.03], [-0.072, 1.49, FACE + 0.015], '#f46a9a'), box([0.12, 0.085, 0.03], [0.072, 1.49, FACE + 0.015], '#f46a9a'), box([0.3, 0.025, 0.035], [0, 1.535, FACE + 0.015], '#c22e68')],
];

interface Top { color: string; trim?: string; extra?: () => Part[] }
const stripes = (color: string, ys = [0.86, 1.02]): Part[] => ys.map((y) => taper(0.262 + (1.18 - y) * 0.15, 0.27 + (1.18 - y) * 0.15, 0.07, [0, y, 0], color, 10));
const buttons = (color: string): Part[] => [0.88, 1.0, 1.12].map((y) => ball(0.028, [0, y, 0.3 - (y - 0.88) * 0.2], color, 5));
const vest = (color: string): Part[] => [-1, 1].map((k) => box([0.14, 0.42, 0.04], [k * 0.13, 0.99, 0.265], color, [-0.14, 0, 0]));
const apron = (color: string): Part[] => [box([0.34, 0.56, 0.05], [0, 0.74, 0.32], color), box([0.04, 0.24, 0.02], [-0.11, 1.09, 0.28], color), box([0.04, 0.24, 0.02], [0.11, 1.09, 0.28], color)];
const cape = (color: string): Part[] => [box([0.56, 0.86, 0.05], [0, 0.78, -0.33], color, [0.12, 0, 0]), box([0.48, 0.1, 0.34], [0, 1.22, -0.1], color)];
const fur = (color: string): Part[] => [-0.24, -0.09, 0.09, 0.24].map((x) => ball(0.1, [x, 1.22, 0.1 - Math.abs(x) * 0.25], color, 6));

const TOPS: Top[] = [
  { color: '#f0a328' },
  { color: '#3f9a46', extra: () => vest('#8a5a2e') },
  { color: '#c8283f', extra: () => apron('#7a4a2a') },
  { color: '#a8499c', extra: () => buttons(GOLD) },
  { color: '#f3e3b8', trim: '#b9773c', extra: () => vest('#8c1830') },
  { color: '#3567c4', extra: () => buttons(GOLD) },
  { color: '#f5cf2e', extra: () => stripes('#4a2a1a') },
  { color: '#c8283f', trim: '#8c1830', extra: () => cape('#8c1830') },
  { color: '#8a6438', extra: () => fur('#e8cfa0') },
  { color: '#22a8b0', trim: GOLD, extra: () => [box([0.07, 0.44, 0.03], [0, 0.99, 0.28], GOLD, [-0.14, 0, 0])] },
  { color: '#e2604a', extra: () => apron('#f8efd8') },
  { color: '#2f8a5a', trim: '#1c5a3a', extra: () => [box([0.3, 0.3, 0.05], [0, 1.01, 0.27], '#e2a84a', [-0.14, 0, 0]), ball(0.06, [0, 1.05, 0.31], '#8a521c', 6), ball(0.14, [-0.31, 1.16, 0], '#e2a84a', 7), ball(0.14, [0.31, 1.16, 0], '#e2a84a', 7)] },
  { color: '#33246e', extra: () => [...cape('#241a58'), ...[[-0.18, 1.0], [0.14, 0.82], [0.02, 0.6], [-0.1, 0.46], [0.2, 0.52]].map(([x, y]) => ball(0.03, [x, y, -0.39 - (1.2 - y) * 0.1], '#ffe066', 5, true))] },
  { color: '#f46a9a', extra: () => [ball(0.06, [-0.045, 1.04, 0.28], '#c8183f', 6), ball(0.06, [0.045, 1.04, 0.28], '#c8183f', 6), cone(0.09, 0.12, [0, 0.97, 0.3], '#c8183f', 6, [Math.PI, 0, 0])] },
  { color: '#2f8440', extra: () => stripes('#f3e3b8') },
  { color: '#1f3f8a', extra: () => [...stripes('#f8efd8', [0.9, 1.04]), box([0.36, 0.14, 0.05], [0, 1.2, -0.2], '#f8efd8')] },
  { color: '#7a35b8', trim: '#fbf3df', extra: () => [...cape('#5a2390'), ...fur('#fbf3df'), ball(0.045, [0, 1.12, 0.29], '#e0304a', 6, true)] },
  { color: '#f07a1c', trim: '#c2560c', extra: () => [...[-0.16, 0, 0.16].map((x) => box([0.025, 0.4, 0.02], [x, 0.98, 0.29 - Math.abs(x) * 0.2], '#c2560c', [-0.14, 0, 0])), cone(0.09, 0.14, [0.08, 1.24, 0.19], '#4f9c34', 4, [0, 0, -1.2])] },
  { color: '#12a58a', extra: () => [[-0.17, 0.92, '#ff6f91'], [0.12, 1.08, '#ffe066'], [0.18, 0.86, '#ff8a3a'], [-0.08, 1.12, '#fbf3df']].map(([x, y, c]) => ball(0.05, [x as number, y as number, 0.29 - ((y as number) - 0.88) * 0.2], c as string, 6)) },
  { color: '#5a7a2e', trim: '#3a5a1e', extra: () => [...[-1, 1].flatMap((k) => [ball(0.16, [k * 0.3, 1.19, 0], '#d8a868', 7), ball(0.1, [k * 0.38, 1.12, 0.06], '#d8a868', 6)]), box([0.08, 0.6, 0.03], [0, 0.98, 0.27], '#4a2a1a', [-0.14, 0, 0.6])] },
];

interface Bottom { color: string; cut?: 'skirt' | 'shorts' | 'baggy'; band?: string }
const BOTTOMS: Bottom[] = [
  { color: '#7a4a28' }, { color: '#2f5fb0' }, { color: '#8c1f36' }, { color: '#2f7440' },
  { color: '#6d37a3', cut: 'baggy' }, { color: '#d8342f', cut: 'skirt', band: GOLD }, { color: '#3f7fe0', cut: 'skirt', band: '#fbf3df' },
  { color: '#e8b12a', band: '#2f5fb0' }, { color: '#1f9e9a', cut: 'shorts' }, { color: '#2f7440', cut: 'skirt', band: '#c8283f' },
  { color: '#f3e3b8' }, { color: '#f07a1c', cut: 'baggy' },
  // 12-19: renk sıralarını tamamlayan yeni altlar
  { color: '#d8342f', cut: 'baggy' }, { color: '#7a1f33', cut: 'shorts' }, { color: '#e8b12a', cut: 'skirt', band: '#7a4a28' }, { color: '#3f8c40', cut: 'shorts' },
  { color: '#6f7a32', band: '#f3e3b8' }, { color: '#1f3f8a', cut: 'baggy' }, { color: '#7a35b8', cut: 'skirt', band: '#fbf3df' }, { color: '#f46a9a' },
];

interface Shoe { color: string; tall?: boolean; sole?: string; tip?: boolean; sandal?: boolean }
const SHOES: Shoe[] = [
  { color: '#4a2f22' }, { color: '#c8283f', tall: true }, { color: '#f5cf2e', tall: true }, { color: '#9a6236', sandal: true },
  { color: '#6d37a3', tip: true }, { color: '#2f6fd8', sole: '#fbf3df' }, { color: '#7a1f33' }, { color: '#2f8440', tall: true },
  { color: '#f2c23e', sole: '#b9773c' }, { color: '#f46a9a' },
  // 10-19: renk sıralarını tamamlayan yeni ayakkabılar
  { color: '#d8342f', sole: '#fbf3df' }, { color: '#7a1f33', tall: true }, { color: '#3f8c40', sandal: true }, { color: '#2f6a30', tall: true }, { color: '#3f9a46', tip: true },
  { color: '#2f6fd8', tall: true }, { color: '#1f9e9a' }, { color: '#3f7fe0', sandal: true }, { color: '#7a35b8', tall: true }, { color: '#b98cff', tip: true },
];

/** Gri gölge figürü: eski, ayrıntısız gövde. */
function cloakBody(s: { color: string; skin: string; trim: string }): Part[] {
  const { color, skin, trim } = s;
  return [
    box([0.18, 0.18, 0.28], [-0.14, 0.09, 0.03], trim), box([0.18, 0.18, 0.28], [0.14, 0.09, 0.03], trim),
    box([0.14, 0.26, 0.15], [-0.13, 0.3, 0], trim), box([0.14, 0.26, 0.15], [0.13, 0.3, 0], trim),
    taper(0.23, 0.36, 0.8, [0, 0.8, 0], color, 10),
    taper(0.37, 0.37, 0.07, [0, 0.45, 0], trim, 10),
    taper(0.11, 0.33, 0.2, [0, 1.24, 0], trim, 10),
    cyl(0.29, 0.09, [0, 0.86, 0], trim, 10), box([0.11, 0.1, 0.04], [0, 0.86, 0.29], trim),
    ball(0.12, [-0.3, 1.14, 0], trim, 8), ball(0.12, [0.3, 1.14, 0], trim, 8),
    box([0.12, 0.46, 0.14], [-0.34, 0.91, 0], color, [0, 0, -0.22]), box([0.12, 0.46, 0.14], [0.34, 0.91, 0], color, [0, 0, 0.22]),
    ball(0.085, [-0.4, 0.66, 0], skin, 8), ball(0.085, [0.4, 0.66, 0], skin, 8),
    ball(0.18, [0, 1.47, 0.01], skin, 10),
  ];
}

function legs(b: Bottom): Part[] {
  const bare = b.cut === 'skirt' || b.cut === 'shorts';
  const w = b.cut === 'baggy' ? 0.21 : 0.15;
  const out: Part[] = [-0.12, 0.12].map((x) => box([bare ? 0.12 : w, 0.52, bare ? 0.13 : w + 0.02], [x, 0.42, 0], bare ? SKIN : b.color));
  out.push(taper(0.25, 0.27, 0.18, [0, 0.69, 0], b.color, 10));
  if (b.cut === 'skirt') out.push(taper(0.25, 0.43, 0.42, [0, 0.52, 0], b.color, 12), ...(b.band ? [taper(0.41, 0.435, 0.07, [0, 0.36, 0], b.band, 12)] : []));
  else if (b.cut === 'shorts') out.push(...[-0.12, 0.12].map((x) => box([0.18, 0.22, 0.2], [x, 0.57, 0], b.color)));
  else if (b.cut === 'baggy') out.push(...[-0.12, 0.12].map((x) => ball(0.135, [x, 0.4, 0], b.color, 7)));
  else if (b.band) out.push(...[-0.12, 0.12].flatMap((x) => [0.3, 0.48].map((y) => box([w + 0.015, 0.06, w + 0.035], [x, y, 0], b.band!))));
  return out;
}

const feet = (s: Shoe): Part[] => [-0.14, 0.14].flatMap((x) => {
  if (s.sandal) return [box([0.19, 0.05, 0.3], [x, 0.025, 0.04], s.color), box([0.14, 0.11, 0.22], [x, 0.105, 0.03], SKIN), box([0.17, 0.035, 0.06], [x, 0.15, 0.07], s.color)];
  return [
    box([0.18, 0.18, 0.28], [x, 0.09, 0.03], s.color),
    ...(s.tall ? [box([0.19, 0.2, 0.2], [x, 0.26, 0], s.color), box([0.2, 0.045, 0.21], [x, 0.37, 0], GOLD)] : []),
    ...(s.sole ? [box([0.19, 0.05, 0.3], [x, 0.025, 0.035], s.sole)] : []),
    ...(s.tip ? [cone(0.06, 0.2, [x, 0.14, 0.23], s.color, 6, [1.0, 0, 0]), ball(0.03, [x, 0.22, 0.3], GOLD, 5)] : []),
  ];
});

const cache = new Map<string, Part[]>();
/** Aynı model için hep aynı diziyi döndürür. */
const once = (key: string, build: () => Part[]): Part[] => {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key)!;
};

/** Kolları ve bacakları ayrı oynayan figür: her uzuv kendi ekleminden döner. */
export type LimbName = 'legL' | 'legR' | 'armL' | 'armR';
export interface Figure {
  body: Part[];
  limbs: { name: LimbName; pivot: Vec3; parts: Part[] }[];
}
const HIP = 0.7, SHOULDER = 1.15;
const figureOf = (body: Part[], legs: Part[], arms: Part[]): Figure => ({
  body: [...body, ...legs.filter((p) => p.pos[0] === 0)],
  limbs: [
    { name: 'legL', pivot: [-0.12, HIP, 0], parts: legs.filter((p) => p.pos[0] < 0) },
    { name: 'legR', pivot: [0.12, HIP, 0], parts: legs.filter((p) => p.pos[0] > 0) },
    { name: 'armL', pivot: [-0.29, SHOULDER, 0], parts: arms.filter((p) => p.pos[0] < 0) },
    { name: 'armR', pivot: [0.29, SHOULDER, 0], parts: arms.filter((p) => p.pos[0] > 0) },
  ],
});
const figures = new Map<string, Figure>();

export function figure(id: CharacterId): Figure {
  let out = figures.get(id);
  if (!out) figures.set(id, (out = buildFigure(id)));
  return out;
}

function buildFigure(id: CharacterId): Figure {
  const look = parseLook(id) ?? parseLook(DEFAULT_LOOKS[0])!;
  const top = TOPS[look.top];
  const trim = top.trim ?? shade(top.color, 0.68);
  const body = [
    cyl(0.285, 0.09, [0, 0.77, 0], DARK_WOOD, 10), box([0.11, 0.1, 0.04], [0, 0.77, 0.285], GOLD),
    taper(0.23, 0.3, 0.46, [0, 1.02, 0], top.color, 10),
    taper(0.11, 0.3, 0.16, [0, 1.25, 0], trim, 10),
    ball(0.12, [-0.28, 1.15, 0], trim, 8), ball(0.12, [0.28, 1.15, 0], trim, 8),
    ...(top.extra?.() ?? []),
    ball(0.18, [0, 1.47, 0.01], SKIN, 10),
    ...eyesOn(0.185),
    box([0.08, 0.025, 0.02], [-0.065, 1.54, 0.18], HAIR), box([0.08, 0.025, 0.02], [0.065, 1.54, 0.18], HAIR),
    ball(0.04, [0, 1.44, 0.19], shade(SKIN, 0.9), 6),
    box([0.07, 0.015, 0.02], [0, 1.39, 0.175], '#b35a50'),
    ball(0.17, [0, 1.52, -0.07], HAIR, 8),
    ...MASKS[look.mask](),
    ...HATS[look.hat](),
  ];
  const arms = [
    box([0.12, 0.46, 0.14], [-0.33, 0.93, 0], top.color, [0, 0, -0.22]), box([0.12, 0.46, 0.14], [0.33, 0.93, 0], top.color, [0, 0, 0.22]),
    ball(0.085, [-0.39, 0.68, 0], SKIN, 8), ball(0.085, [0.39, 0.68, 0], SKIN, 8),
  ];
  return figureOf(body, [...feet(SHOES[look.shoes]), ...legs(BOTTOMS[look.bottom])], arms);
}

const whole = (f: Figure) => [...f.body, ...f.limbs.flatMap((l) => l.parts)];
/** Tek parça hali (duran karakterler için). */
export const character = (id: CharacterId): Part[] => once(`c:${id}`, () => whole(figure(id)));

/** Seçim düğmesindeki renk noktası. */
export function itemColor(part: LookPart, i: number): string | null {
  if (part === 'top') return TOPS[i].color;
  if (part === 'bottom') return BOTTOMS[i].color;
  if (part === 'shoes') return SHOES[i].color;
  return (part === 'hat' ? HATS : MASKS)[i]()[0]?.color ?? null;
}

/** Işıktan etkilenmeyen kopya: seçim ekranında gece de renkler belli olsun. */
export const lit = (id: CharacterId): Part[] => once(`lit:${id}`, () => character(id).map((part) => ({ ...part, glow: true })));

export const LOOK_SIZES = { hat: HATS.length, mask: MASKS.length, top: TOPS.length, bottom: BOTTOMS.length, shoes: SHOES.length };

let shade_: Figure | null = null;
export function shadowFigure(): Figure {
  if (shade_) return shade_;
  const dark = shade(SHADOW_GRAY, 0.72);
  const all = [...cloakBody({ color: SHADOW_GRAY, skin: shade(SHADOW_GRAY, 0.55), trim: dark }), ...hood(dark)];
  const isLeg = (p: Part) => p.pos[0] !== 0 && p.pos[1] < 0.45;
  const isArm = (p: Part) => Math.abs(p.pos[0]) >= 0.33 && p.pos[1] < 1;
  return (shade_ = figureOf(all.filter((p) => !isLeg(p) && !isArm(p)), all.filter(isLeg), all.filter(isArm)));
}
export const shadow = (): Part[] => once('shadow', () => whole(shadowFigure()));
/** Üst kıyafetin rengi oyuncunun rengidir (ev sancağı). */
export const characterColor = (id: CharacterId) => TOPS[(parseLook(id) ?? parseLook(DEFAULT_LOOKS[0])!).top].color;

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
        parts.push({ ...quad([P(s * a * half, y + ha * rise, -end), P(s * a * half, y + ha * rise, end), P(s * b * half, y + hb * rise, end), P(s * b * half, y + hb * rise, -end)], shade(color, k)), surf: SURF.shingle });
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
export type HouseState = 'alive' | 'dead' | 'ruin';
// Evden eve küçük farklar: duvar tonu, kapı rengi, kepenk, çiçeklik, baca yeri, tabela, yel değirmeni, kabaklar.
const WALLS = ['#94552f', '#a05d34', '#8a4f2c', '#9b5d38', '#885030', '#a26238'];
const DOORS = ['#a9672f', '#7a3a2a', '#2f5f4a', '#3a4f7a', '#7a2f45', '#b5892f'];

/** Evin yere oturması: ezilmiş toprak, kenarda dolgu taşları, taşların arasından çimen. */
const settle = (style: number): Part[] => {
  const out: Part[] = [
    cyl(2.3, 0.03, [0.05, 0.012, 0.1], '#6f6a3a', 18), cyl(2.15, 0.04, [0.05, 0.02, 0.1], '#7a6a45', 16), cyl(1.8, 0.05, [0.05, 0.028, 0.1], '#66583b', 14),
    box([2.42, 0.12, 2.12], [0, 0.06, 0], '#6a5c52'),
  ];
  const tones = ['#9a8a80', '#83756f', '#ab9b8c'];
  // Arka ve sol kenara da taş dizisi (ön ve sağda zaten var).
  for (let i = 0; i <= 8; i++) {
    out.push(ball(0.17 + (i % 3) * 0.03, [-1.15 + (i * 2.3) / 8, 0.12, -1.0], tones[i % 3], 6));
    out.push(ball(0.17 + ((i + 2) % 3) * 0.03, [-1.15, 0.12, -1.0 + (i * 2.0) / 8], tones[(i + 2) % 3], 6));
  }
  // Taşların ve duvarın dibinde çimen öbekleri.
  for (let i = 0; i < 18; i++) {
    const a = i * 0.349 + style * 0.7, rx = 1.5 + ((i * 7 + style) % 5) * 0.06, rz = 1.35 + ((i * 3 + style) % 4) * 0.05;
    out.push(cone(0.07, 0.26, [Math.sin(a) * rx, 0.13, Math.cos(a) * rz], ['#5a9a34', '#6aae3c', '#4a8a30'][i % 3], 4, [0.15 * Math.sin(i), 0, 0.15 * Math.cos(i)]));
  }
  return out;
};

export const house = (p: Palette, style = 0, state: HouseState = 'alive'): Part[] => once(`h:${p.dark}:${style}:${state}:${ruinLook}`, () => {
  if (state === 'ruin') return ruinOf(p, style);
  const roofColor = ['#68392a', '#5a3026', '#2b4d63', '#713f27', '#4e2d3a', '#2e3f60'][style % 6];
  const wood = WALLS[(style * 7 + 1) % 6];
  const door = DOORS[(style * 5 + 3) % 6];
  const open = state === 'dead';
  // Sahibi ölünce pencereler ve sundurma lambaları söner.
  const win = open ? '#1b1512' : p.window;
  const chimney = style % 4 < 2 ? 0.66 : -0.66;
  const tall = style % 3 === 1 ? 0.3 : 0;
  return [
    ...settle(style),
    // Dört cephe ve üç farklı çatı profili. Kapı ve pencere konumları sabit.
    ...(style%4===0 ? [-1,1].map(x=>box([.18,2.06,.18],[x*1.02,1.05,.88],'#745441')) :
      style%4===1 ? [box([1.36,.1,.56],[-.18,1.31,1.11],roofColor,[.16,0,0]),box([1.4,.09,.09],[-.18,1.26,1.4],'#ba864d')] :
      style%4===2 ? [-1,1].map(x=>box([.28,1.05,.28],[x*.99,.57,.89],'#73665b',[0,0,x*.13])) :
      [box([1.56,.1,.34],[0,1.7,1.16],'#5b3927'),...[-.7,-.47,.47,.7].map(x=>box([.055,.36,.06],[x,1.87,1.3],'#9f714a'))]),
    ...(open ? [box([.68,.1,.08],[.55,1,1.01],'#5b4436',[0,0,.42]),box([.72,.11,.08],[.54,.92,1.02],'#6d5040',[0,0,-.37])] : []),
    box([2.2, 0.34, 1.9], [0, 0.17, 0], '#8b7a70'), ...rocks(2.3, 2),
    box([1.9, 1.2 + tall, 1.65], [0, 0.94 + tall / 2, 0], wood),
    ...planks(1.9, 1.2 + tall, 0.94 + tall / 2, 0.84, wood),
    ...[[-0.96, 0.84], [0.96, 0.84], [0.96, -0.84]].map(([x, z]) => box([0.15, 1.3 + tall, 0.15], [x, 0.96 + tall / 2, z], '#59321f')),
    box([2.04, 0.11, 1.78], [0, 1.53 + tall, 0], '#59321f'),
    // Ana çatı (mahya sağdan sola) ve kapının üstünde öne bakan ikinci çatı.
    ...roof({ z: 0, y: 1.55 + tall, half: 1.34, rise: 1.31+.14*Math.floor(style/4), length: 2.25, color: roofColor, turn: true, wall: wood }),
    ...roof({ x: -0.22, z: 0.55, y: 1.5 + tall, half: 0.92, rise: 1.2, length: 1.35, color: roofColor, wall: wood }),
    ...litWindow(-0.22, 1.98 + tall, 1.2, 0.34, 0.34, win),
    // Kapı, basamaklar, sundurma direkleri
    box([0.54, 0.88, 0.07], [-0.22, 0.78, 0.88], '#4a2a1a'),
    // Kapı: sahibi ölünce ardına kadar açık, içerisi karanlık kalır.
    ...(open
      ? [box([0.4, 0.8, 0.05], [-0.22, 0.74, 0.9], '#0f0908'), box([0.4, 0.8, 0.07], [-0.37, 0.74, 1.09], door, [0, -1.31, 0])]
      : [box([0.4, 0.8, 0.09], [-0.22, 0.74, 0.89], door), ball(0.035, [-0.1, 0.74, 0.95], '#ffd66b', 5)]),
    box([0.78, 0.13, 0.3], [-0.22, 0.27, 1.08], '#b58a5a'), box([0.92, 0.11, 0.3], [-0.22, 0.14, 1.3], '#9d744a'), box([1.04, 0.09, 0.26], [-0.22, 0.045, 1.5], '#86633f'),
    ...[-0.68, 0.24].flatMap((x) => [box([0.09, 0.95, 0.09], [x, 0.78, 1.2], '#59321f'), box([0.13, 0.15, 0.13], [x, 1.14, 1.27], open ? '#3a2e22' : '#ffdf7a', undefined, !open)]),
    ...litWindow(0.55, 1.0, 0.89, 0.46, 0.5, win), ...litWindow(-0.74, 1.0, 0.89, 0.18, 0.46, win),
    // Yan duvar pencereleri
    ...[-1, 1].flatMap((k) => [
      box([0.06, 0.6, 0.64], [k * 0.97, 1.0, 0.02], '#5a3320'), box([0.08, 0.46, 0.5], [k * 0.98, 1.0, 0.02], win, undefined, true), box([0.1, 0.46, 0.035], [k * 0.98, 1.0, 0.02], '#6b3f24'),
    ]),
    // Baca
    box([0.36, 1.5 + tall, 0.36], [chimney, 2.1 + tall / 2, -0.55], '#8b7a70'), box([0.47, 0.11, 0.47], [chimney, 2.9 + tall, -0.55], '#a99a8c'), box([0.22, 0.12, 0.22], [chimney, 3.0 + tall, -0.55], '#2f2624'),
    // Fıçı, sandıklar, odunlar, çalı
    taper(0.17, 0.17, 0.44, [1.22, 0.22, 0.62], '#9a6236', 10), cyl(0.188, 0.045, [1.22, 0.12, 0.62], '#4a4650', 10), cyl(0.188, 0.045, [1.22, 0.33, 0.62], '#4a4650', 10),
    box([0.32, 0.3, 0.32], [0.72, 0.15, 1.22], '#b98245', [0, 0.3, 0]), box([0.22, 0.2, 0.22], [0.74, 0.4, 1.2], '#a06c38', [0, -0.3, 0]),
    ...[0, 1, 2, 3, 4].map((i) => cyl(0.085, 0.5, [-1.22, 0.09 + (i > 2 ? 0.15 : 0), -0.5 + (i > 2 ? (i - 3) * 0.17 + 0.085 : i * 0.17)], i % 2 ? '#8a5630' : '#b37a45', 7, [0, 0, Math.PI / 2])),
    ball(0.22, [-1.15, 0.2, 0.75], '#4f7a2e', 6), ball(0.15, [-0.95, 0.14, 0.98], '#5f8c34', 6),
    // Küçük farklar
    ...(style % 3 !== 2 ? [0.22, 0.88].map((x) => box([0.15, 0.5, 0.04], [x === 0.22 ? 0.22 : 0.88, 1.0, 0.93], door)) : []),
    ...(style % 2 === 0 ? [box([0.62, 0.13, 0.16], [0.55, 0.66, 0.99], '#59321f'), ...[-0.2, -0.07, 0.06, 0.19].map((o, i) => ball(0.065, [0.55 + o, 0.76, 0.99], ['#ff6f91', '#ffe066', '#ffffff', '#c59bff'][i], 5))] : []),
    ...(style % 5 === 1 ? [box([0.03, 0.03, 0.03], [0, -9, 0], '#000000'), box([0.5, 0.26, 0.04], [-1.05, 0.78, 1.26], '#d9b06a'), cyl(0.02, 0.5, [-1.05, 1.02, 1.26], '#59321f', 5)] : []),
    ...(style % 4 === 3 ? [cyl(0.02, 0.5, [-0.22, 3.6 + tall, 0], '#3a3a40', 5), box([0.4, 0.07, 0.03], [-0.22, 3.82 + tall, 0], '#c9a24a'), cone(0.07, 0.14, [0.0, 3.82 + tall, 0], '#c9a24a', 4, [0, 0, -1.57])] : []),
    ...(style % 3 === 0 ? [ball(0.15, [-0.62, 0.13, 1.45], '#e8862a', 7), ball(0.11, [-0.84, 0.1, 1.35], '#d97a22', 6)] : []),
    // Sancak direği
    cyl(0.035, 2.0, [-1.3, 1.0, 1.12], '#59321f', 6), ball(0.07, [-1.3, 2.03, 1.12], '#ffd66b', 6),
  ];
});

/** Yıkık ev modelleri (0-5). Oyunda her bombalanan ev için biri seçilir; -1: evin numarasına göre. */
export const RUIN_NAMES = ['Kömür iskelet', 'Patlama çukuru', 'Yarı yıkık', 'Çökmüş çatı', 'Enkaz yığını', 'Alev alan ev', 'İskelet + yarım duvar', 'Kemik çatı', 'Çöken iskelet'];
let ruinLook = -1;
export const setRuinLook = (n: number) => { ruinLook = n; };
const CHAR = ['#3a251b', '#2b1b14', '#46301f'];
const ash = (r = 2.1): Part[] => [cyl(r, 0.02, [0, 0.015, 0.1], '#2a211b', 14), cyl(r * 0.7, 0.025, [0, 0.03, 0.05], '#1c1612', 12)];
const foundation = (): Part[] => [box([2.2, 0.34, 1.9], [0, 0.17, 0], '#7a6a60'), ...rocks(2.3, 2)];
const embers = (spots: [number, number, number][], tall = 1): Part[] => [
  ...spots.map(([x, y, z], i) => box([0.2 - i * 0.012, 0.05, 0.16], [x, y, z], i % 2 ? '#ff5a1a' : '#ff8a2a', [0, i, 0], true)),
  ...spots.filter((_, i) => i % 2 === 0).map(([x, y, z]) => cone(0.1 * tall, 0.34 * tall, [x, y + 0.14 * tall, z], '#ffae2e', 5, undefined, true)),
];
const debris = (n: number, reach: number): Part[] => Array.from({ length: n }, (_, i) => {
  const a = i * 2.4 + 0.5, d = reach * (0.75 + ((i * 37) % 10) / 24);
  return box([0.5 - (i % 3) * 0.09, 0.07, 0.12], [Math.sin(a) * d, 0.08, Math.cos(a) * d * 0.9], CHAR[i % 3], [0, a, 0.1 * (i % 2)]);
});
const doorFrame = (): Part[] => [
  box([0.07, 0.88, 0.09], [-0.49, 0.78, 0.9], CHAR[0]), box([0.07, 0.88, 0.09], [0.05, 0.78, 0.9], CHAR[0]), box([0.6, 0.07, 0.09], [-0.22, 1.2, 0.9], CHAR[2], [0, 0, 0.06]),
  box([0.78, 0.13, 0.3], [-0.22, 0.27, 1.08], '#8a7a6a'), box([0.92, 0.11, 0.3], [-0.22, 0.14, 1.3], '#7a6a5a'),
];

const ruinOf = (p: Palette, style: number): Part[] => {
  const roof = shade(['#68392a', '#5a3026', '#2b4d63', '#713f27', '#4e2d3a', '#2e3f60'][style % 6], 0.5);
  // Seçilen model: Çöken iskelet.
  const kind = ruinLook >= 0 ? ruinLook : 8;
  const [c0, c1, c2] = CHAR;
  switch (kind) {
    case 0: // Kömür iskelet: yalnızca yanmış kiriş çatkısı ayakta, içinde alevler
      return [
        ...foundation(), ...ash(), box([1.9, 0.06, 1.65], [0, 0.37, 0], '#2a1c16'),
        ...[[-0.96, 0.84], [0.96, 0.84], [0.96, -0.84], [-0.96, -0.84]].map(([x, z], i) => box([0.15, 1.5 - (i % 2) * 0.35, 0.15], [x, 1.1 - (i % 2) * 0.17, z], CHAR[i % 3], [0.04 * i, 0, 0.05 * (i - 1.5)])),
        box([2.0, 0.12, 0.12], [0, 1.78, 0.84], c1, [0, 0, 0.05]), box([2.0, 0.12, 0.12], [0, 1.6, -0.84], c0), box([0.12, 0.12, 1.7], [0.96, 1.72, 0], c2, [0, 0, -0.06]),
        // Çatı kaburgaları
        ...[-0.6, 0, 0.6].flatMap((x, i) => [box([0.1, 1.5, 0.1], [x, 2.3 - i * 0.1, 0.4], c1, [0.7, 0, 0.1 * i]), box([0.1, 1.5, 0.1], [x, 2.3 - i * 0.1, -0.4], c0, [-0.7, 0, 0])]),
        box([0.12, 0.12, 1.2], [0, 3.0, 0], c0), ...doorFrame(), ...debris(6, 1.7),
        ...embers([[-0.4, 0.42, 0.2], [0.3, 0.42, -0.2], [0, 0.42, 0.55], [0.5, 0.42, 0.4]], 1.8),
        box([0.36, 1.0, 0.36], [0.66, 0.85, -0.55], '#8b7a70'), box([0.3, 0.28, 0.3], [0.7, 1.5, -0.5], '#7a6a60', [0.2, 0.4, 0.3]),
      ];
    case 1: // Patlama çukuru: temel dağılmış, ortası çukur, savrulmuş tahtalar
      return [
        cyl(2.3, 0.03, [0, 0.02, 0.1], '#2a211b', 16), cyl(1.7, 0.035, [0, 0.04, 0.1], '#1c1612', 14), cyl(1.0, 0.04, [0, 0.06, 0.1], '#0f0b09', 12),
        ...Array.from({ length: 10 }, (_, i) => {
          const a = i * 0.628 + 0.3, d = 1.45 + (i % 3) * 0.18;
          return box([0.5, 0.26 + (i % 2) * 0.14, 0.42], [Math.sin(a) * d, 0.16, Math.cos(a) * d * 0.85], i % 2 ? '#7a6a60' : '#6a5c54', [0.2 * i, a, 0.15]);
        }),
        ...Array.from({ length: 9 }, (_, i) => box([0.9 - (i % 3) * 0.2, 0.08, 0.14], [Math.sin(i * 1.9) * 0.9, 0.3 + (i % 4) * 0.22, Math.cos(i * 1.9) * 0.7], CHAR[i % 3], [0.5 * i, i, 0.6 + 0.2 * i])),
        box([0.36, 1.1, 0.36], [1.5, 0.3, 0.8], '#8b7a70', [0, 0.5, 1.45]), box([0.3, 0.3, 0.3], [1.1, 0.2, 1.2], '#7a6a60', [0.3, 0.4, 0.2]),
        box([0.15, 1.1, 0.15], [-1.0, 0.7, -0.9], c1, [0.1, 0, 0.35]), box([0.15, 0.7, 0.15], [1.0, 0.45, -1.0], c0, [0.2, 0, -0.5]),
        ...embers([[0, 0.12, 0.1], [0.4, 0.12, 0.4], [-0.45, 0.12, -0.1], [0.2, 0.12, -0.45], [-0.3, 0.12, 0.5]], 1.3), ...debris(7, 2.2),
      ];
    case 2: // Yarı yıkık: arka ve yan duvar ayakta, ön duvar ve çatının yarısı yok
      return [
        ...foundation(), ...ash(), box([1.9, 0.06, 1.65], [0, 0.37, 0], '#2a1c16'),
        box([1.9, 1.25, 0.15], [0, 1.0, -0.82], c0), box([0.16, 0.95, 1.65], [0.96, 0.85, 0], c1, [0, 0, 0.04]), box([0.16, 0.4, 1.0], [-0.96, 0.55, -0.3], c2),
        box([0.5, 0.45, 0.17], [-0.4, 1.2, -0.82], '#1c1612'), box([0.5, 0.45, 0.17], [0.4, 1.1, -0.82], '#ff7a2a', undefined, true),
        // Yarım çatı: bir yüzü sarkmış
        box([1.9, 0.1, 1.3], [0.2, 1.9, -0.4], roof, [0.75, 0, 0.1]), box([1.5, 0.1, 0.9], [-0.3, 0.9, 0.2], roof, [0.25, 0.25, 0.2]),
        box([0.15, 1.7, 0.15], [-0.96, 1.15, 0.84], c1, [0, 0, 0.1]), box([0.15, 0.55, 0.15], [0.96, 0.7, 0.84], c0),
        box([0.36, 1.5, 0.36], [0.66, 1.45, -0.55], '#8b7a70'), box([0.47, 0.11, 0.47], [0.66, 2.25, -0.55], '#7a6a60', [0.1, 0.3, 0.1]),
        ...doorFrame().slice(0, 0), box([0.78, 0.13, 0.3], [-0.22, 0.27, 1.08], '#8a7a6a'), box([0.92, 0.11, 0.3], [-0.22, 0.14, 1.3], '#7a6a5a'),
        ...embers([[-0.3, 0.42, 0.3], [0.3, 0.42, 0.4], [0, 0.42, -0.2], [-0.6, 0.42, 0.7]], 1.6), ...debris(6, 1.8),
      ];
    case 3: // Çökmüş çatı: duvarlar yarıya kadar kara, çatı içeri çökmüş, baca yerinde
      return [
        ...foundation(), ...ash(),
        box([1.9, 0.75, 0.15], [0, 0.72, -0.82], c0), box([1.9, 0.55, 0.15], [0, 0.62, 0.82], c1), box([0.15, 0.7, 1.65], [0.96, 0.7, 0], c2), box([0.15, 0.85, 1.65], [-0.96, 0.78, 0], c0),
        box([1.7, 0.1, 1.25], [-0.2, 1.1, -0.1], roof, [0.3, 0.1, 0.22]), box([1.5, 0.1, 1.1], [0.35, 0.85, 0.2], roof, [-0.28, -0.2, -0.3]), box([1.0, 0.1, 0.9], [-0.3, 0.65, 0.35], roof, [0.1, 0.5, 0.15]),
        box([0.14, 1.3, 0.14], [0, 1.2, 0], c1, [0.5, 0.4, 0.2]), box([0.14, 1.2, 0.14], [0.3, 1.1, -0.3], c0, [-0.4, 0.1, 0.5]), box([0.14, 1.1, 0.14], [-0.5, 1.0, 0.2], c2, [0.3, 0, -0.6]),
        box([0.36, 1.5, 0.36], [0.66, 1.1, -0.55], '#8b7a70'), box([0.47, 0.11, 0.47], [0.66, 1.9, -0.55], '#a99a8c'), box([0.22, 0.12, 0.22], [0.66, 2.0, -0.55], '#2f2624'),
        ...doorFrame(), ...embers([[0.2, 1.0, 0.4], [-0.5, 0.8, 0.5], [0.6, 0.9, -0.2], [-0.1, 1.2, -0.3]], 1.6), ...debris(5, 1.7),
      ];
    case 4: // Enkaz yığını: kiriş ve tahta tepesi, üstünde alev
      return [
        ...foundation(), ...ash(2.3), box([1.9, 0.06, 1.65], [0, 0.37, 0], '#2a1c16'),
        ...Array.from({ length: 16 }, (_, i) => {
          const a = i * 2.2, d = 0.15 + (i % 5) * 0.22, h = 0.55 + (4 - Math.abs((i % 5) - 2)) * 0.16;
          return box([1.3 - (i % 4) * 0.2, 0.12, 0.16], [Math.sin(a) * d, h + (i % 3) * 0.12, Math.cos(a) * d * 0.8], i % 4 === 0 ? roof : CHAR[i % 3], [0.6 * Math.sin(i), a, 0.5 * Math.cos(i * 1.7)]);
        }),
        box([0.16, 1.9, 0.16], [-0.3, 1.45, 0.1], c1, [0.2, 0, 0.35]), box([0.16, 1.6, 0.16], [0.4, 1.3, -0.1], c0, [-0.15, 0, -0.4]),
        ...[[0.1, 1.75, 0.0], [-0.4, 1.4, 0.2], [0.5, 1.4, 0.2]].map(([x, y, z], i) => cone(0.2 - i * 0.03, 0.6, [x, y, z], i ? '#ff7a22' : '#ffae2e', 5, undefined, true)),
        ...doorFrame(), ...embers([[-0.8, 0.42, 0.5], [0.8, 0.42, 0.3], [0.6, 0.42, -0.6]], 1.2), ...debris(6, 1.9),
      ];
    case 6: // İskelet + yarım duvar: arka ve yan duvar ayakta, açık tarafta yanmış çatı kaburgaları, bir yanda sarkan çatı levhası
      return [
        ...foundation(), ...ash(), box([1.9, 0.06, 1.65], [0, 0.37, 0], '#2a1c16'),
        box([1.9, 1.2, 0.15], [0, 0.97, -0.82], c0), box([0.16, 0.9, 1.65], [0.96, 0.82, 0], c1, [0, 0, 0.04]),
        box([0.5, 0.4, 0.17], [-0.35, 1.15, -0.82], '#ff7a2a', undefined, true),
        ...[[-0.96, 0.84], [-0.96, -0.84], [0.96, 0.84]].map(([x, z], i) => box([0.15, 1.5 - i * 0.3, 0.15], [x, 1.1 - i * 0.15, z], CHAR[i % 3], [0.05 * i, 0, 0.06 * (i - 1)])),
        box([2.0, 0.12, 0.12], [-0.05, 1.8, 0.84], c1, [0, 0, 0.05]),
        ...[-0.7, -0.2].flatMap((x, i) => [box([0.1, 1.5, 0.1], [x, 2.25 - i * 0.1, 0.4], c1, [0.7, 0, 0.1 * i]), box([0.1, 1.5, 0.1], [x, 2.25 - i * 0.1, -0.4], c0, [-0.7, 0, 0])]),
        box([0.12, 0.12, 1.3], [-0.45, 2.95, 0], c0), box([1.0, 0.1, 1.4], [0.55, 1.75, -0.1], roof, [0.6, 0, -0.28]),
        box([0.36, 1.5, 0.36], [0.66, 1.4, -0.55], '#8b7a70'), box([0.47, 0.11, 0.47], [0.66, 2.2, -0.55], '#7a6a60', [0.1, 0.3, 0.1]),
        ...doorFrame(), ...embers([[-0.4, 0.42, 0.3], [0.2, 0.42, 0.4], [0, 0.42, -0.2], [0.6, 0.42, 0.1]], 1.7), ...debris(6, 1.8),
      ];
    case 7: // Kemik çatı: tam yükseklikte arka duvar, kırık kaburga çatkısı, üstüne devrilmiş çatı levhası
      return [
        ...foundation(), ...ash(),
        box([1.9, 1.3, 0.15], [0, 1.0, -0.82], c0), box([0.5, 0.45, 0.17], [0.35, 1.15, -0.82], '#ff7a2a', undefined, true), box([0.5, 0.45, 0.17], [-0.45, 1.15, -0.82], '#1c1612'),
        box([0.16, 0.55, 1.65], [-0.96, 0.62, 0], c2), box([0.16, 0.35, 1.0], [0.96, 0.52, 0.2], c1),
        ...[[-0.96, 0.84], [0.96, 0.84], [0.96, -0.84], [-0.96, -0.84]].map(([x, z], i) => box([0.15, 1.6, 0.15], [x, 1.15, z], CHAR[i % 3], [0.03 * i, 0, 0.04])),
        box([2.0, 0.12, 0.12], [0, 1.82, 0.84], c1), box([2.0, 0.12, 0.12], [0, 1.82, -0.84], c0), box([0.12, 0.12, 1.7], [-0.96, 1.85, 0], c2),
        ...[-0.75, -0.25, 0.25, 0.75].flatMap((x, i) => i === 2 ? [box([0.1, 1.5, 0.1], [x, 2.3, -0.4], c0, [-0.7, 0, 0])]
          : [box([0.1, 1.5, 0.1], [x, 2.3, 0.4], c1, [0.7, 0, 0]), box([0.1, 1.5, 0.1], [x, 2.3, -0.4], c0, [-0.7, 0, 0])]),
        box([0.12, 0.12, 1.9], [0, 3.0, 0], c0, [0, 0, 0.02]),
        box([1.3, 0.1, 1.0], [0.55, 1.25, 0.3], roof, [-0.5, 0.15, 0.35]), box([0.1, 1.3, 0.1], [0.4, 0.9, 0.9], c2, [0.9, 0, 0.1]),
        ...doorFrame(), ...embers([[-0.3, 0.42, 0.2], [0.3, 0.42, 0.3], [0.5, 0.42, -0.2]], 1.9), ...debris(5, 1.8),
      ];
    case 8: // Çöken iskelet: alçak duvarlar, yamuk iskelet, mahya kirişinden sarkan tek levha, baca ayakta
      return [
        ...foundation(), ...ash(), box([1.9, 0.06, 1.65], [0, 0.37, 0], '#2a1c16'),
        box([1.9, 0.7, 0.15], [0, 0.72, -0.82], c0), box([0.16, 0.5, 1.65], [0.96, 0.62, 0], c1), box([0.16, 0.85, 0.9], [-0.96, 0.8, -0.35], c2),
        box([0.5, 0.35, 0.17], [-0.3, 0.9, -0.82], '#ff7a2a', undefined, true),
        ...[[-0.96, 0.84], [0.96, 0.84], [0.96, -0.84], [-0.96, -0.84]].map(([x, z], i) => box([0.15, 1.7 - i * 0.12, 0.15], [x, 1.25 - i * 0.06, z], CHAR[i % 3], [0.12 * (i - 1.5), 0, 0.12 * (1.5 - i)])),
        box([0.12, 0.12, 1.8], [0.1, 2.55, 0], c0, [0, 0, 0.2]),
        ...[-0.6, 0, 0.6].flatMap((x, i) => [box([0.1, 1.4, 0.1], [x + 0.1, 2.0, 0.45], c1, [0.7 + 0.12 * i, 0, 0.2]), box([0.1, 1.2, 0.1], [x + 0.1, 1.8 - i * 0.1, -0.5], c0, [-0.9, 0, 0.2])]),
        box([1.5, 0.1, 1.1], [0.4, 1.6, 0.5], roof, [0.95, 0, 0.12]),
        box([0.36, 1.6, 0.36], [0.66, 1.15, -0.55], '#8b7a70'), box([0.47, 0.11, 0.47], [0.66, 2.0, -0.55], '#a99a8c'), box([0.22, 0.12, 0.22], [0.66, 2.1, -0.55], '#2f2624'),
        ...doorFrame(), ...embers([[-0.4, 0.42, 0.3], [0.3, 0.42, 0.5], [0.1, 0.42, -0.2], [-0.6, 0.42, 0.7]], 1.7), ...debris(6, 1.8),
      ];
    default: // Alev alan ev: duvarlar kara, çatı yer yer yok, tepeden alev fışkırıyor
      return [
        ...foundation(),
        box([1.9, 1.2, 1.65], [0, 0.94, 0], '#2b1b14'), box([1.94, 0.3, 1.7], [0, 0.55, 0], '#1c1612'),
        ...[[-0.96, 0.84], [0.96, 0.84], [0.96, -0.84], [-0.96, -0.84]].map(([x, z], i) => box([0.15, 1.3, 0.15], [x, 0.96, z], CHAR[i % 3])),
        ...[[-0.6, 1.0, 0.86], [0.55, 1.0, 0.86]].map(([x, y, z]) => box([0.36, 0.4, 0.06], [x, y, z], '#ff6a1a', undefined, true)),
        box([0.06, 0.4, 0.4], [0.98, 1.0, 0], '#ff6a1a', undefined, true), box([0.06, 0.4, 0.4], [-0.98, 1.0, 0.2], '#ff8a2a', undefined, true),
        box([0.54, 0.88, 0.07], [-0.22, 0.78, 0.88], '#1c1612'),
        // Kalan çatı kemikleri
        box([2.0, 0.1, 0.8], [0, 1.85, 0.5], roof, [0.85, 0, 0]), box([1.0, 0.1, 0.8], [0.6, 2.15, -0.5], roof, [-0.8, 0, 0.1]),
        box([0.1, 1.5, 0.1], [-0.5, 2.3, -0.4], c0, [-0.7, 0, 0.1]), box([0.1, 1.5, 0.1], [-0.9, 2.2, 0.4], c1, [0.8, 0, 0]),
        ...[[0, 2.0, 0], [-0.5, 2.1, -0.4], [0.5, 2.1, 0.3], [-0.9, 1.9, 0.2], [0.8, 1.9, -0.3]].map(([x, y, z], i) => cone(0.3 - i * 0.03, 1.0 + (i % 2) * 0.4, [x, y + 0.2, z], i % 2 ? '#ff7a22' : '#ffbe3a', 6, undefined, true)),
        box([0.36, 1.5, 0.36], [0.66, 2.1, -0.55], '#8b7a70'), box([0.47, 0.11, 0.47], [0.66, 2.9, -0.55], '#a99a8c'),
        ...doorFrame().slice(3), ...debris(4, 1.8),
      ];
  }
};
/** Sancağın bezi evden ayrıdır: kıyafet değişince yalnızca bu yenilenir, ev baştan kurulmaz. */
export const banner = (color: string): Part[] => once(`ban:${color}`, () => [
  box([0.5, 0.56, 0.045], [-1.03, 1.7, 1.12], color), box([0.5, 0.09, 0.055], [-1.03, 1.86, 1.12], '#ffe9b0'),
]);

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
    ...textured(SURF.leaves, [
    taper(0.2, 0.82, 0.9, [0, 0.88, 0], shade(c, 0.88), 9), taper(0.15, 0.66, 0.85, [0, 1.45, 0], c, 9),
    taper(0.05, 0.46, 0.85, [0, 2.02, 0], shade(c, 1.12), 9),
    ]),
  ];
});
export const oak = (tone: number): Part[] => once(`oak:${tone}`, () => {
  const c = ['#4f9c34', '#6cb03a', '#3f8c40'][tone];
  return [
    cyl(0.17, 0.9, [0, 0.45, 0], WOOD, 6),
    ...textured(SURF.leaves, [
    ball(0.66, [0, 1.3, 0], c, 7), ball(0.48, [0.42, 1.12, 0.2], shade(c, 0.86), 6),
    ball(0.45, [-0.36, 1.2, 0.3], shade(c, 1.08), 6), ball(0.4, [0.02, 1.82, 0], shade(c, 1.2), 6),
    ]),
  ];
});
export const bush = (): Part[] => once('bush', () => textured(SURF.leaves, [
  ball(0.32, [0, 0.2, 0], '#4a9a36', 7), ball(0.24, [0.27, 0.15, 0.08], '#5cae3c', 6), ball(0.22, [-0.24, 0.14, 0.05], '#3f862f', 6),
  ball(0.05, [0.08, 0.5, 0.1], '#e8435a', 5), ball(0.05, [-0.18, 0.34, 0.15], '#e8435a', 5),
]));
export const rock = (): Part[] => once('rock', () => [
  ball(0.34, [0, 0.14, 0], '#9d9b97', 6), ball(0.22, [0.32, 0.08, 0.12], '#b6b3ad', 5), ball(0.14, [-0.3, 0.06, 0.18], '#85837f', 5),
]);
/** Çiçek öbeği: saplı, yapraklı, taç yapraklı çiçekler ve çim tutamları. */
export const flowerPatch = (): Part[] => once('flowers', () => {
  const colors = ['#ff6f91', '#ffe066', '#ffffff', '#b98cff', '#ff9a3a', '#8fd0ff'];
  const out: Part[] = Array.from({ length: 6 }, (_, i) => ball(0.13, [Math.sin(i * 1.05) * 0.3, 0.02, Math.cos(i * 1.05) * 0.3], '#5c8f2c', 5));
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + 0.3, r = 0.06 + (i % 5) * 0.085, h = 0.2 + (i % 4) * 0.045, c = colors[i % colors.length];
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    out.push(cyl(0.012, h, [x, h / 2, z], '#3f8a2a', 4));
    out.push(box([0.1, 0.012, 0.05], [x + 0.04, h * 0.45, z], '#4fa634', [0, a, 0.5]));
    for (let k = 0; k < 5; k++) out.push(ball(0.036, [x + Math.sin(k * 1.2566) * 0.05, h + 0.01, z + Math.cos(k * 1.2566) * 0.05], c, 5));
    out.push(ball(0.032, [x, h + 0.025, z], i % 3 === 1 ? '#c8641e' : '#ffd23a', 5));
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, r = 0.25 + (i % 3) * 0.1;
    out.push(cone(0.04, 0.2 + (i % 2) * 0.06, [Math.sin(a) * r, 0.1, Math.cos(a) * r], i % 2 ? '#4fa634' : '#3f8a2a', 4));
  }
  return out;
});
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
export const stall = (): Part[] => once('stall', () => {
  const fruit = (x: number, z: number, color: string, r = 0.095): Part => ball(r, [x, 0.78, z], color, 6);
  return [
    // Tezgâh: tahta gövde, örtü ve ön yazı tahtası
    box([1.6, 0.6, 0.66], [0, 0.3, 0], WOOD), ...[-0.55, -0.18, 0.18, 0.55].map((x) => box([0.03, 0.56, 0.02], [x, 0.3, 0.335], DARK_WOOD)),
    box([1.7, 0.08, 0.78], [0, 0.64, 0], '#b37a45'), box([1.72, 0.02, 0.5], [0, 0.69, 0.14], '#f4ead2'), box([1.72, 0.2, 0.025], [0, 0.57, 0.4], '#2f7a8a'),
    // Direkler ve kiriş
    ...[-0.8, 0.8].flatMap((x) => [cyl(0.045, 1.55, [x, 0.78, -0.34], DARK_WOOD, 6), cyl(0.045, 1.3, [x, 0.65, 0.34], DARK_WOOD, 6)]),
    box([1.8, 0.07, 0.08], [0, 1.52, -0.34], DARK_WOOD),
    // Çizgili tente ve etekleri
    ...Array.from({ length: 8 }, (_, i) => box([0.22, 0.07, 1.05], [-0.77 + i * 0.22, 1.5 - 0.0, 0.0], i % 2 ? '#fff0d8' : '#d8483a', [0.28, 0, 0])),
    ...Array.from({ length: 8 }, (_, i) => ball(0.12, [-0.77 + i * 0.22, 1.4, 0.46], i % 2 ? '#fff0d8' : '#d8483a', 6)),
    // Meyveler: kasa kasa
    box([0.56, 0.1, 0.34], [-0.45, 0.74, 0.05], '#a9743a'), ...[[-0.62, 0.05], [-0.45, 0.14], [-0.28, 0.04], [-0.54, -0.06], [-0.36, -0.07]].map(([x, z], i) => fruit(x, z + 0.0, i % 2 ? '#e8452f' : '#c9382a')),
    box([0.5, 0.1, 0.34], [0.12, 0.74, 0.08], '#a9743a'), ...[[0.0, 0.08], [0.15, 0.16], [0.26, 0.05], [0.07, -0.02], [0.2, -0.02]].map(([x, z]) => fruit(x, z, '#f2a52a')),
    ...[[0.55, 0.1], [0.68, 0.04], [0.62, 0.18]].map(([x, z]) => ball(0.1, [x, 0.77, z], '#7ab83c', 6)),
    // Sepet, çuval ve fıçı
    box([0.36, 0.3, 0.36], [1.12, 0.15, 0.12], '#b98245'), ball(0.13, [1.12, 0.38, 0.12], '#6cb03a', 6), ball(0.11, [1.08, 0.36, 0.16], '#8bc34a', 6),
    taper(0.12, 0.26, 0.4, [-1.1, 0.2, 0.15], '#d8c49a', 7), box([0.1, 0.04, 0.04], [-1.1, 0.4, 0.16], '#8a6a3a'),
    // Asılı fener ve tabela
    cyl(0.01, 0.2, [0.7, 1.28, 0.42], IRON, 4), box([0.1, 0.12, 0.1], [0.7, 1.12, 0.42], '#ffdf7a', undefined, true),
    box([0.42, 0.18, 0.03], [-0.2, 1.22, 0.45], '#f4ead2'), box([0.3, 0.03, 0.04], [-0.2, 1.22, 0.47], '#a33a2a'),
  ];
});
export const well = (): Part[] => once('well', () => {
  const stones = Array.from({ length: 14 }, (_, i) => {
    const a = i * (Math.PI * 2 / 14);
    return box([0.3, 0.26, 0.22], [Math.sin(a) * 0.62, 0.15 + (i % 2) * 0.03, Math.cos(a) * 0.62], i % 3 === 0 ? '#c8c5bd' : i % 3 === 1 ? STONE : '#a29f98', [0, a, 0]);
  });
  const rim = Array.from({ length: 14 }, (_, i) => {
    const a = i * (Math.PI * 2 / 14) + 0.11;
    return box([0.3, 0.22, 0.24], [Math.sin(a) * 0.62, 0.4 + (i % 2) * 0.02, Math.cos(a) * 0.62], i % 3 === 0 ? '#d0cdc5' : '#bab7af', [0, a, 0]);
  });
  return [
    cyl(0.78, 0.08, [0, 0.04, 0], '#8d8a82', 14), ...stones, ...rim, 
    cyl(0.54, 0.05, [0, 0.545, 0], '#2f7fb8', 14), ball(0.12, [0.1, 0.52, 0.1], '#8fcdf0', 6),
    // Yosun ve çalılık
    ball(0.1, [0.5, 0.12, 0.45], '#4a8a3a', 5), ball(0.08, [-0.55, 0.1, 0.4], '#5a9a3a', 5), ball(0.09, [0.1, 0.1, -0.68], '#4a8a3a', 5),
    // Direkler, kiriş ve makara
    box([0.12, 1.45, 0.12], [-0.6, 0.98, 0], DARK_WOOD), box([0.12, 1.45, 0.12], [0.6, 0.98, 0], DARK_WOOD),
    box([0.07, 0.07, 0.8], [-0.6, 0.4, 0], DARK_WOOD), box([0.07, 0.07, 0.8], [0.6, 0.4, 0], DARK_WOOD),
    cyl(0.055, 1.32, [0, 1.35, 0], WOOD, 7, [0, 0, Math.PI / 2]), cyl(0.09, 0.3, [0, 1.35, 0], '#6b3f26', 8, [0, 0, Math.PI / 2]),
    cyl(0.03, 0.34, [0.62, 1.35, 0.22], IRON, 4, [Math.PI / 2, 0, 0]), box([0.04, 0.04, 0.2], [0.68, 1.35, 0.34], IRON),
    // Halat ve kova
    cyl(0.012, 0.5, [0.12, 1.08, 0], '#d8c49a', 4), taper(0.14, 0.11, 0.2, [0.12, 0.74, 0], WOOD, 8), cyl(0.15, 0.02, [0.12, 0.84, 0], IRON, 8),
    // Çatı: iki yüzlü kiremit, mahya ve saçak
    ...textured(SURF.shingle, [gable([1.7, 0.56, 1.1], [0, 1.88, 0], '#b8493a')]), box([0.12, 0.1, 1.18], [0, 2.17, 0], '#7c2c24'),
    box([1.72, 0.05, 0.1], [0, 1.58, 0.55], DARK_WOOD), box([1.72, 0.05, 0.1], [0, 1.58, -0.55], DARK_WOOD),
  ];
});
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

