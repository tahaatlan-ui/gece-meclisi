// Köyün süs yapıları: yel değirmeni, gölet ve çan kulesi. Hepsi kodla kurulur (özgün tasarım).
import { ball, box, cone, cyl, gable, SURF, taper, textured, type Part, type Vec3 } from './models';

const WOOD = '#9a6236', DARK = '#6d4226', PLANK = '#b37a45', STONE = '#b9b5ac', STONE_D = '#8f8b84', STONE_L = '#d3cfc4', IRON = '#565b69', GOLD = '#f2c23e';
const MOSS = '#5f8a3a', LEAF = '#4f9a3c', ROOF = '#8a3a2c', ROOF_D = '#6e2d23', CREAM = '#f1e6c9', LAMP = '#ffdf7a';
const ring = (n: number, r: number, make: (a: number, i: number) => Part): Part[] => Array.from({ length: n }, (_, i) => make((i / n) * Math.PI * 2, i));
const at = (a: number, r: number, y: number): Vec3 => [Math.sin(a) * r, y, Math.cos(a) * r];

// ============================================================ Yel değirmeni
/** Gövdenin ön yüzü +X yönüne bakar. Kanatlar ayrı döner. */
export const WINDMILL_HUB: Vec3 = [0.8, 3.55, 0];
const WINDMILL: Part[] = [
  // Taş kaide ve zemin
  cyl(1.7, 0.1, [0, 0.05, 0], '#7d7a72', 14),
  ...ring(18, 1.42, (a, i) => box([0.5, 0.34 + (i % 3) * 0.05, 0.36], [...at(a, 1.4, 0.2)] as Vec3, i % 2 ? STONE : STONE_D, [0, a, 0])),
  ...textured(SURF.stone, [taper(1.02, 1.28, 0.7, [0, 0.62, 0], STONE, 14)]),
  // Beyaz sıvalı gövde, ahşap kuşaklar
  taper(0.82, 1.1, 3.1, [0, 2.25, 0], '#ecdfbd', 14),
  ...[1.1, 2.0, 2.9].map((y) => cyl(1.1 - (y - 0.7) * 0.115, 0.12, [0, y, 0], DARK, 14)),
  ...[0.3, 1.3, 2.3].flatMap((y) => ring(8, 0.96 - (y - 0.7) * 0.11, (a) => box([0.09, 0.9, 0.05], [...at(a, 0.98 - (y - 0.7) * 0.115 + 0.01, y + 0.5)] as Vec3, DARK, [0, a, 0]))),
  // Kapı: kemerli, demir menteşeli, üç taş basamak
  box([0.07, 0.82, 0.58], [1.04, 1.1, 0], DARK), cyl(0.29, 0.07, [1.045, 1.51, 0], DARK, 10, [0, 0, Math.PI / 2]),
  box([0.04, 0.8, 0.12], [1.09, 1.1, -0.2], PLANK), box([0.04, 0.8, 0.12], [1.09, 1.1, 0.2], PLANK), box([0.04, 0.06, 0.5], [1.1, 1.3, 0], IRON), box([0.04, 0.06, 0.5], [1.1, 0.85, 0], IRON),
  ball(0.04, [1.11, 1.05, 0.2], GOLD, 5),
  box([0.12, 0.08, 1.0], [1.12, 0.62, 0], STONE_L), box([0.34, 0.1, 1.3], [1.28, 0.55, 0], STONE), box([0.5, 0.1, 1.5], [1.4, 0.46, 0], STONE_D),
  // Pencereler: panjurlu, çiçek saksılı, geceleri yanar
  ...[[1.85, 0.62], [2.55, 0.42]].flatMap(([y, ang], k) => {
    const r = 0.86 - (y - 0.7) * 0.112, a = 0.0 + (k ? 0.95 : -0.95);
    const [x, , z] = at(a, r + 0.02, 0);
    return [
      box([0.1, 0.5, 0.34], [x, y, z], DARK, [0, a, 0]), box([0.06, 0.4, 0.24], [x * 1.012, y, z * 1.012], LAMP, [0, a, 0], true),
      box([0.08, 0.5, 0.12], [at(a - 0.38, r + 0.02, 0)[0], y, at(a - 0.38, r + 0.02, 0)[2]], '#3f7a8a', [0, a - 0.38, 0]),
      box([0.08, 0.5, 0.12], [at(a + 0.38, r + 0.02, 0)[0], y, at(a + 0.38, r + 0.02, 0)[2]], '#3f7a8a', [0, a + 0.38, 0]),
      box([0.2, 0.09, 0.4], [at(a, r + 0.11, 0)[0], y - 0.3, at(a, r + 0.11, 0)[2]], PLANK, [0, a, 0]),
      ball(0.07, [at(a - 0.12, r + 0.13, 0)[0], y - 0.2, at(a - 0.12, r + 0.13, 0)[2]], '#e8523a', 5), ball(0.06, [at(a + 0.12, r + 0.13, 0)[0], y - 0.2, at(a + 0.12, r + 0.13, 0)[2]], '#f2c23e', 5),
    ];
  }),
  // Galeri: ahşap kat, korkuluk direkleri ve tırabzan
  cyl(1.05, 0.1, [0, 3.2, 0], DARK, 14),
  ...ring(14, 0.98, (a) => box([0.07, 0.42, 0.07], [...at(a, 0.98, 3.46)] as Vec3, WOOD)),
  ...ring(28, 0.98, (a) => box([0.19, 0.06, 0.07], [...at(a, 0.98, 3.68)] as Vec3, PLANK, [0, a + Math.PI / 2, 0])),
  // Başlık: kiremitli kubbe, saçak, demir kuşak
  cyl(0.84, 0.3, [0, 3.45, 0], WOOD, 14),
  ...textured(SURF.shingle, [cone(1.14, 1.3, [0, 4.35, 0], ROOF, 14), cone(1.0, 1.0, [0, 4.5, 0], ROOF_D, 14)]),
  cyl(1.16, 0.07, [0, 3.72, 0], ROOF_D, 14),
  ...ring(14, 1.12, (a, i) => ball(0.1, [...at(a, 1.1, 3.7)] as Vec3, i % 2 ? ROOF : ROOF_D, 5)),
  // Hava gülü
  cyl(0.03, 0.8, [0, 5.4, 0], IRON, 5), box([0.7, 0.05, 0.04], [0.2, 5.62, 0], IRON), cone(0.09, 0.26, [0.58, 5.62, 0], GOLD, 3, [0, 0, -Math.PI / 2]),
  box([0.34, 0.24, 0.03], [-0.2, 5.62, 0], GOLD), ball(0.07, [0, 5.0, 0], GOLD, 6),
  // Kanat mili ve göbek
  cyl(0.15, 0.75, [0.55, 3.55, 0], IRON, 8, [0, 0, Math.PI / 2]), ball(0.24, [0.98, 3.55, 0], GOLD, 8), cone(0.2, 0.34, [1.1, 3.55, 0], DARK, 8, [0, 0, -Math.PI / 2]),
  // Kuyruk direği, kuyruk makarası ve merdiven (arkada)
  cyl(0.06, 3.0, [-1.8, 0.8, 0], DARK, 6, [0, 0, 1.0]), cyl(0.1, 0.1, [-2.85, 0.2, 0], DARK, 8), box([0.1, 0.1, 0.55], [-3.0, 0.14, 0], DARK),
  box([0.08, 1.4, 0.07], [-1.05, 1.5, -0.2], WOOD, [0, 0, 0.25]), box([0.08, 1.4, 0.07], [-1.05, 1.5, 0.2], WOOD, [0, 0, 0.25]),
  ...[0.4, 0.8, 1.2, 1.6, 2.0].map((y) => box([0.07, 0.05, 0.44], [-0.98 - y * 0.0 + (0.25 * (y - 1.5)) * 0.0 - y * 0.12 * 0 + 0.0, 0.5 + y * 0.72, 0], PLANK)),
  // Un çuvalları, fıçı, sandık ve saman (kapının yanında)
  ...[[0.95, 0.9, 0.0], [1.15, 0.84, 0.3], [0.95, 0.88, -0.28]].map(([x, z, r], i) => taper(0.13, 0.22, 0.46, [x + 0.7, 0.23, z - 0.4 + (i - 1) * 0.1 + 0.4], '#e7dcc0', 8, [0, r, 0])),
  cyl(0.27, 0.55, [1.5, 0.28, -0.85], '#8a5a34', 10), cyl(0.285, 0.05, [1.5, 0.26, -0.85], IRON, 10), cyl(0.285, 0.05, [1.5, 0.45, -0.85], IRON, 10),
  box([0.5, 0.36, 0.4], [1.55, 0.18, 0.95], PLANK, [0, 0.3, 0]), box([0.52, 0.05, 0.42], [1.55, 0.37, 0.95], DARK, [0, 0.3, 0]),
  cyl(0.2, 0.34, [-1.2, 0.17, 0.95], '#e8bc44', 9, [0, 0, Math.PI / 2]), ball(0.2, [-1.3, 0.2, 1.3], '#e8bc44', 6),
  // Duvardaki asma fener
  cyl(0.015, 0.2, [1.05, 1.95, 0.72], IRON, 4), box([0.1, 0.13, 0.1], [1.05, 1.78, 0.72], LAMP, undefined, true),
  // Çevreye taş yol parçaları ve çimen tutamları
  ...ring(7, 2.1, (a, i) => ball(0.14 + (i % 2) * 0.05, [...at(a + 0.2, 2.15, 0.07)] as Vec3, i % 2 ? STONE : STONE_D, 5)),
  ...ring(10, 1.85, (a, i) => cone(0.08, 0.26, [...at(a + 0.1, 1.8 + (i % 3) * 0.12, 0.14)] as Vec3, i % 2 ? MOSS : LEAF, 4)),
];
export const windmill = (): Part[] => WINDMILL;

/** Kanatlar göbeğin etrafında YZ düzleminde kurulur; tilt ile döner. Kafes iskeletli, bezli yelkenler. */
export const WINDMILL_BLADES: Part[] = [
  ball(0.0, [0, 0, 0], DARK, 3),
  ...[0, 1, 2, 3].flatMap((k) => {
    const a = (k * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const dir = (d: number, side = 0): Vec3 => [0, c * d - s * side, s * d + c * side];
    const rot: Vec3 = [a, 0, 0];
    return [
      box([0.12, 4.0, 0.11], dir(2.05), DARK, rot),
      // Kafes: iki uzun çıta ve enine çıtalar
      box([0.05, 3.2, 0.05], dir(2.35, 0.34), WOOD, rot), box([0.05, 3.2, 0.05], dir(2.35, 0.86), WOOD, rot),
      ...[0.7, 1.15, 1.6, 2.05, 2.5, 2.95, 3.4].map((d) => box([0.05, 0.05, 0.96], dir(d, 0.6), WOOD, rot)),
      // Bez yelken: krem, uçta kırmızı şerit
      box([0.03, 2.6, 0.5], dir(2.3, 0.6), CREAM, rot), box([0.032, 0.42, 0.5], dir(3.35, 0.6), '#c9473a', rot),
      ...[0.9, 1.5, 2.1, 2.7].map((d) => box([0.035, 0.02, 0.5], dir(d + 0.15, 0.6), '#d9ccaa', rot)),
    ];
  }),
];

// ============================================================ Gölet
const reeds = (x: number, z: number, n: number): Part[] => Array.from({ length: n }, (_, i) => {
  const dx = Math.sin(i * 2.3) * 0.16, dz = Math.cos(i * 1.7) * 0.14, h = 0.75 + (i % 3) * 0.2;
  return [cyl(0.02, h, [x + dx, h / 2, z + dz], '#6e9440', 4, [Math.sin(i) * 0.1, 0, Math.cos(i * 2) * 0.1]), ...(i % 2 ? [cyl(0.05, 0.26, [x + dx, h + 0.1, z + dz], '#7a4a2a', 6)] : [cone(0.07, 0.4, [x + dx, h + 0.1, z + dz], '#7ea848', 4)])];
}).flat();
const duck = (x: number, z: number, r: number, k = 1, tone = '#8a6a44', head = '#2f8a58'): Part[] => {
  const [s, c] = [Math.sin(r), Math.cos(r)];
  const p = (fx: number, fy: number, fz: number): Vec3 => [x + (s * fz + c * fx) * k, fy * k, z + (c * fz - s * fx) * k];
  return [
    ball(0.17 * k, p(0, 0.2, 0), tone, 7), ball(0.13 * k, p(0, 0.21, -0.07), '#f2efe6', 6),
    ball(0.1 * k, p(0, 0.38, 0.14), head, 7), cone(0.05 * k, 0.15 * k, [...p(0, 0.36, 0.28)] as Vec3, '#f2a52a', 4, [Math.PI / 2, r, 0]),
    box([0.1 * k, 0.04 * k, 0.16 * k], p(0, 0.3, -0.18), tone, [0.5, r, 0]), box([0.03 * k, 0.1 * k, 0.16 * k], p(-0.12, 0.24, -0.02), '#6e5236', [0, r, 0.25]),
    box([0.03 * k, 0.1 * k, 0.16 * k], p(0.12, 0.24, -0.02), '#6e5236', [0, r, -0.25]), ball(0.015 * k, p(0.06, 0.41, 0.2), '#111', 4),
  ];
};
const lily = (x: number, z: number, r: number, flower?: string): Part[] => [
  cyl(r, 0.02, [x, 0.085, z], '#4a9a46', 10), cyl(r * 0.5, 0.025, [x + r * 0.3, 0.09, z], '#5cae52', 8),
  ...(flower ? [...ring(6, 0.07, (a) => cone(0.05, 0.16, [x + Math.sin(a) * 0.07, 0.17, z + Math.cos(a) * 0.07], flower, 4, [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5])), ball(0.045, [x, 0.14, z], '#f2c23e', 5)] : []),
];
const POND: Part[] = [
  // Su: üst üste binen elipsler, çamurlu kıyı ve açık renkli dalgalar
  cyl(2.15, 0.04, [0.1, 0.02, 0], '#6b5a3a', 22), cyl(1.9, 0.06, [0, 0.04, 0], '#2f7fb8', 22), cyl(1.35, 0.065, [0.55, 0.045, -0.35], '#3a8ac4', 18), cyl(1.1, 0.07, [-0.6, 0.05, 0.4], '#2f7fb8', 16),
  ...[0.4, 0.7, 1.0].map((r, i) => cyl(r, 0.012, [0.1 * i, 0.088, 0.1], ['#7fc2ee', '#9fd4f4', '#bfe6fa'][i], 16)),
  // Taş kenar: büyük, küçük, yosunlu
  ...ring(22, 1.95, (a, i) => ball(0.2 + (i % 4) * 0.06, [Math.sin(a) * (2.0 + (i % 3) * 0.08), 0.12, Math.cos(a) * (1.8 + (i % 3) * 0.06)], i % 3 ? (i % 2 ? STONE : STONE_D) : STONE_L, 6)),
  ...ring(9, 1.95, (a, i) => ball(0.12, [Math.sin(a + 0.1) * 2.0, 0.28, Math.cos(a + 0.1) * 1.8], MOSS, 5)),
  // Nilüferler
  ...lily(0.6, 0.5, 0.26, '#f2a0c8'), ...lily(-0.7, -0.3, 0.3), ...lily(0.2, -0.75, 0.24, '#ffffff'), ...lily(-0.2, 0.7, 0.22), ...lily(1.1, -0.2, 0.2), ...lily(-1.2, 0.5, 0.2, '#f2a0c8'),
  // Kurbağa
  ball(0.08, [0.6 + 0.12, 0.17, 0.5 + 0.05], '#5fae4a', 6), ball(0.045, [0.6 + 0.16, 0.24, 0.5 + 0.02], '#5fae4a', 5),
  // Ördekler ve yavruları
  ...duck(-0.35, 0.15, 0.9), ...duck(0.55, -0.45, -0.7, 1, '#7a5a3a', '#2f8a58'),
  ...duck(-0.05, -0.15, 0.4, 0.55, '#f2d24a', '#f2d24a'), ...duck(0.2, 0.0, 0.5, 0.55, '#f2d24a', '#f2d24a'),
  // Kamışlar ve çalılar
  ...reeds(1.75, 0.9, 7), ...reeds(-1.6, -0.9, 6), ...reeds(0.5, -1.85, 5),
  ball(0.34, [-1.9, 0.3, 0.6], '#4f9a3c', 6), ball(0.26, [-1.75, 0.22, 0.85], '#5cae52', 6),
  // Küçük ahşap iskele, fener ve kayıkçı küreği
  box([1.3, 0.07, 0.62], [-0.2, 0.3, 1.95], PLANK), ...[-0.75, 0.35].flatMap((x) => [box([0.08, 0.34, 0.08], [x, 0.14, 1.7], DARK), box([0.08, 0.34, 0.08], [x, 0.14, 2.2], DARK)]),
  box([0.07, 0.62, 0.07], [0.35, 0.64, 2.2], DARK), box([0.11, 0.14, 0.11], [0.35, 1.04, 2.2], LAMP, undefined, true), cone(0.13, 0.1, [0.35, 1.15, 2.2], IRON, 4),
  // Geçiş taşları
  ...[[1.8, -1.0], [2.2, -1.35], [2.65, -1.55]].map(([x, z]) => cyl(0.22, 0.1, [x, 0.06, z], STONE_L, 7)),
];
export const pond = (): Part[] => POND;

// ============================================================ Çan kulesi
const arch = (x: number, y: number, z: number, side: 'x' | 'z', w: number, h: number, depth: number, color: string, glow = false): Part[] => {
  const size: Vec3 = side === 'x' ? [depth, h, w] : [w, h, depth];
  const roundRot: Vec3 = side === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
  return [box(size, [x, y, z], color, undefined, glow), cyl(w / 2, depth, [x, y + h / 2, z], color, 10, roundRot, glow)];
};
const BELLTOWER: Part[] = [
  // Basamaklı taş kaide
  box([2.0, 0.16, 2.0], [0, 0.08, 0], STONE_D), box([1.76, 0.16, 1.76], [0, 0.24, 0], STONE),
  // Taş gövde: derzli sıralar, köşe taşları
  ...textured(SURF.stone, [box([1.4, 3.3, 1.4], [0, 2.0, 0], STONE)]),
  ...[0.6, 1.2, 1.8, 2.4, 3.0].map((y) => box([1.46, 0.05, 1.46], [0, y + 0.16, 0], STONE_D)),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sz]) => Array.from({ length: 8 }, (_, i) => box([0.24, 0.36, 0.24], [sx * 0.72, 0.5 + i * 0.4, sz * 0.72], i % 2 ? STONE_L : '#c8c4ba'))),
  // Kemerli kapı, demir menteşeli, üstünde yuvarlak pencere
  ...arch(0, 0.32, 0.71, 'z', 0.6, 0.62, 0.08, '#4a2c1c'), box([0.04, 0.9, 0.12], [-0.15, 0.75, 0.76], PLANK), box([0.04, 0.9, 0.12], [0.15, 0.75, 0.76], PLANK),
  box([0.54, 0.05, 0.04], [0, 0.62, 0.77], IRON), box([0.54, 0.05, 0.04], [0, 1.0, 0.77], IRON), ball(0.04, [0.2, 0.75, 0.79], GOLD, 5),
  box([0.9, 0.1, 0.4], [0, 0.31, 0.95], STONE_L), box([0.7, 0.1, 0.3], [0, 0.4, 0.88], STONE),
  cyl(0.19, 0.08, [0, 1.75, 0.71], STONE_L, 12, [Math.PI / 2, 0, 0]), cyl(0.13, 0.1, [0, 1.75, 0.73], LAMP, 12, [Math.PI / 2, 0, 0], true),
  // Dar mazgal pencereler (yan yüzlerde), geceleri yanar
  ...[-1, 1].flatMap((s) => [...arch(s * 0.71, 1.2, 0, 'x', 0.18, 0.4, 0.08, '#3a3a44'), box([0.04, 0.34, 0.1], [s * 0.74, 1.4, 0], LAMP, undefined, true)]),
  ...arch(0, 2.5, -0.71, 'z', 0.18, 0.4, 0.08, '#3a3a44'),
  // Saat: arka plan, rakamlar, akrep-yelkovan
  cyl(0.34, 0.07, [0, 2.65, -0.73], '#f1e6c9', 16, [Math.PI / 2, 0, 0]), ...ring(12, 0.27, (a, i) => ball(0.025, [Math.sin(a) * 0.27, 2.65 + Math.cos(a) * 0.27, -0.78], i % 3 ? DARK : '#c9473a', 4)),
  box([0.03, 0.2, 0.02], [0.0, 2.73, -0.78], '#222'), box([0.14, 0.03, 0.02], [0.06, 2.65, -0.78], '#222'),
  // Sarmaşık
  ...[[-0.65, 0.9], [-0.7, 1.4], [-0.6, 1.9], [-0.66, 0.5], [0.68, 0.7], [0.7, 1.1]].map(([x, y], i) => ball(0.17 + (i % 2) * 0.05, [x, y, 0.5 - i * 0.12], i % 2 ? LEAF : MOSS, 5)),
  // Çan katı: ahşap köşe direkleri, kemerli açıklıklar, içinde altın çan
  box([1.58, 0.14, 1.58], [0, 3.72, 0], DARK),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => box([0.2, 1.3, 0.2], [sx * 0.66, 4.4, sz * 0.66], '#5a3622')),
  ...[0, 1, 2, 3].flatMap((k) => {
    const a = (k * Math.PI) / 2;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    return [
      box([0.9, 0.12, 0.16], [sx * 0.68, 4.95, sz * 0.68], DARK, [0, a, 0]),
      ...[-0.28, 0, 0.28].map((o) => box([0.05, 0.95, 0.05], [sx * 0.67 + sz * o, 4.4, sz * 0.67 - sx * o], '#3a2a20', [0, a, 0])),
      box([0.78, 0.07, 0.1], [sx * 0.68, 3.92, sz * 0.68], PLANK, [0, a, 0]),
    ];
  }),
  box([0.07, 0.07, 1.3], [0, 4.82, 0], IRON), box([0.07, 0.35, 0.07], [0, 4.62, 0.0], IRON),
  taper(0.12, 0.3, 0.52, [0, 4.18, 0], GOLD, 10), cyl(0.32, 0.05, [0, 3.93, 0], '#d9a82e', 10), ball(0.07, [0, 3.88, 0], IRON, 5),
  // Sivri çatı: sekiz yüzlü kiremit külah, saçak, dört çatı penceresi, horoz
  cyl(1.1, 0.1, [0, 5.06, 0], DARK, 8), ...textured(SURF.shingle, [cone(1.05, 1.9, [0, 6.05, 0], ROOF, 8), cone(0.9, 1.5, [0, 6.15, 0], ROOF_D, 8)]),
  ...[0, 1, 2, 3].flatMap((k) => {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const [x, z] = [Math.sin(a) * 0.62, Math.cos(a) * 0.62];
    return [box([0.22, 0.26, 0.2], [x, 5.5, z], DARK, [0, a, 0]), box([0.12, 0.16, 0.04], [Math.sin(a) * 0.74, 5.5, Math.cos(a) * 0.74], LAMP, [0, a, 0], true), cone(0.17, 0.18, [x, 5.72, z], ROOF_D, 4, [0, a + Math.PI / 4, 0])];
  }),
  cyl(0.03, 0.6, [0, 7.3, 0], IRON, 5), ball(0.1, [0, 7.0, 0], GOLD, 6), ball(0.07, [0.1, 7.55, 0], GOLD, 5), cone(0.05, 0.14, [0.22, 7.55, 0], GOLD, 3, [0, 0, -Math.PI / 2]), box([0.05, 0.22, 0.02], [0, 7.62, 0], GOLD),
  // Kapının iki yanında asma fenerler
  ...[-0.48, 0.48].flatMap((x) => [cyl(0.012, 0.3, [x, 1.34, 0.76], IRON, 4), box([0.11, 0.15, 0.11], [x, 1.12, 0.76], LAMP, undefined, true), cone(0.09, 0.09, [x, 1.24, 0.76], IRON, 4)]),
  // Önde taş basamak, fıçı ve çalı
  cyl(0.26, 0.5, [-1.35, 0.25, 1.0], '#8a5a34', 10), cyl(0.27, 0.05, [-1.35, 0.4, 1.0], IRON, 10), ball(0.3, [1.35, 0.26, 1.0], LEAF, 6), ball(0.22, [1.6, 0.18, 0.8], MOSS, 6),
  ...ring(8, 1.4, (a, i) => cone(0.07, 0.24, [...at(a, 1.45 + (i % 3) * 0.1, 0.12)] as Vec3, i % 2 ? MOSS : LEAF, 4)),
];
export const bellTower = (): Part[] => BELLTOWER;
