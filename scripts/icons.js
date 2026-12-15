// Rol sembolleri (özgün çizim): node scripts/icons.js [seçim sayfası klasörü] → assets/roles/*.png
const { chromium } = require('playwright');
const fs = require('fs');

const I = '#f7ecd4', D = '#24121f', R = '#d9334a', G = '#e9bd5f';
const line = (d, w = 6, c = I) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d, c = I) => `<path d="${d}" fill="${c}"/>`;
const dot = (x, y, r, c = I) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const ring = (x, y, r, w = 6, c = I) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const fangs = (y = 0) => `<g transform="translate(0 ${y})">${fill('M26 40 Q50 52 74 40 L74 46 Q50 60 26 46 Z')}${fill('M32 46 L42 49 L36 72 Z')}${fill('M58 49 L68 46 L64 72 Z')}${dot(36, 79, 4, R)}</g>`;

/** 100x100 alan; orta bölge 20..80. */
const SYMBOLS = {
  // başak
  koylu: line('M50 80 L50 34', 5) + [34, 46, 58].map((y) => fill(`M50 ${y + 8} Q34 ${y + 6} 33 ${y - 8} Q48 ${y - 6} 50 ${y + 8} Z`) + fill(`M50 ${y + 8} Q66 ${y + 6} 67 ${y - 8} Q52 ${y - 6} 50 ${y + 8} Z`)).join('') + fill('M50 36 Q41 27 50 16 Q59 27 50 36 Z'),
  // şifa şişesi
  doktor: fill('M42 20 H58 V26 H55 V38 Q74 46 74 62 Q74 82 50 82 Q26 82 26 62 Q26 46 45 38 V26 H42 Z') + fill('M45 52 H55 V60 H63 V70 H55 V78 H45 V70 H37 V60 H45 Z', R),
  // kristal küre
  kahin: ring(50, 45, 25) + fill('M31 45 Q50 27 69 45 Q50 63 31 45 Z') + dot(50, 45, 8, D) + dot(53, 42, 2.5) + fill('M32 72 Q50 64 68 72 L73 82 H27 Z', G),
  // büyüteç
  dedektif: ring(43, 42, 21, 7) + line('M59 58 L76 76', 11, G) + line('M33 38 Q36 29 45 28', 4),
  // gözetleme kulesi gözü
  gozcu: fill('M16 50 Q50 18 84 50 Q50 82 16 50 Z') + dot(50, 50, 15, D) + dot(50, 50, 7, G) + dot(55, 45, 3) + line('M50 22 V14 M28 28 L23 21 M72 28 L77 21', 4),
  // ayak izleri
  izsurucu: `<g transform="rotate(-18 38 62)"><ellipse cx="38" cy="60" rx="9" ry="14" fill="${I}"/><ellipse cx="38" cy="79" rx="6" ry="6" fill="${I}"/></g><g transform="rotate(18 63 36)"><ellipse cx="63" cy="34" rx="9" ry="14" fill="${I}"/><ellipse cx="63" cy="53" rx="6" ry="6" fill="${I}"/></g>`,
  // kapan
  tuzakci: fill('M18 46 L27 30 L33 44 L41 26 L50 43 L59 26 L67 44 L73 30 L82 46 Q50 56 18 46 Z') + fill('M18 56 L27 72 L33 58 L41 76 L50 59 L59 76 L67 58 L73 72 L82 56 Q50 66 18 56 Z') + dot(18, 51, 5, G) + dot(82, 51, 5, G),
  // kalkan
  muhafiz: fill('M50 18 L77 28 V50 Q74 72 50 84 Q26 72 23 50 V28 Z') + fill('M50 28 L68 35 V50 Q66 65 50 74 Z', G) + line('M50 28 V74', 4, D),
  // yay ve ok
  avci: line('M36 18 Q72 30 72 50 Q72 70 36 82', 7, G) + line('M36 18 L36 82', 3) + line('M20 50 H76', 5) + fill('M86 50 L72 42 V58 Z') + line('M20 50 L14 42 M20 50 L14 58 M28 50 L22 42 M28 50 L22 58', 4),
  // muhtar mührü
  muhtar: fill('M36 56 L28 84 L40 78 L46 86 L52 60 Z', R) + fill('M64 56 L72 84 L60 78 L54 86 L48 60 Z', R) + dot(50, 43, 26, G) + ring(50, 43, 19, 3, D) + fill('M50 29 L54 39 L65 39.5 L56.5 46 L59.5 57 L50 50.5 L40.5 57 L43.5 46 L35 39.5 L46 39 Z', D),
  vampir: fangs(-2),
  // taç ve dişler
  lider: fill('M28 36 L24 16 L38 27 L50 12 L62 27 L76 16 L72 36 Z', G) + fangs(6),
  // asma kilit
  engelleyici: line('M36 48 V36 Q36 21 50 21 Q64 21 64 36 V48', 8) + `<rect x="27" y="46" width="46" height="36" rx="7" fill="${I}"/>` + dot(50, 60, 6, D) + fill('M47 62 H53 L55 74 H45 Z', D),
  // soytarı başlığı
  soytari: fill('M28 64 Q20 40 14 36 Q34 30 40 46 Q42 22 50 16 Q58 22 60 46 Q66 30 86 36 Q80 40 72 64 Z') + fill('M50 16 Q58 22 60 46 L50 64 L40 46 Q42 22 50 16 Z', R) + `<rect x="27" y="63" width="46" height="12" rx="4" fill="${G}"/>` + dot(14, 37, 6, G) + dot(86, 37, 6, G) + dot(50, 16, 6, G),
  // bomba
  bombaci: dot(46, 60, 24) + `<rect x="55" y="30" width="16" height="14" rx="3" transform="rotate(45 63 37)" fill="${I}"/>` + line('M68 32 Q74 18 84 24', 4, G) + fill('M84 14 L87 22 L95 24 L87 27 L85 35 L81 27 L73 25 L81 22 Z', R) + line('M32 55 Q34 44 44 41', 4, D),
  // hançer: kavisli ağız, altın kabza
  katil: `<g transform="rotate(32 50 50)">${fill('M42 58 C40 38 46 20 68 8 C61 24 59 40 60 58 Z')}${line('M50 54 C49 40 52 28 60 19', 2.5, D)}${fill('M30 56 Q36 66 50 62 Q64 66 70 56 Q72 70 58 70 H42 Q28 70 30 56 Z', G)}${fill('M44 69 H56 Q53 76 57 83 H43 Q47 76 44 69 Z', G)}${line('M45 74 H55 M45 79 H55', 2, D)}<ellipse cx="50" cy="87" rx="11" ry="6" fill="${G}"/>${dot(50, 63, 3.5, R)}</g>` + fill('M72 56 Q81 68 72 73 Q63 68 72 56 Z', R),
  // yelek
  hayatta: fill('M34 18 L44 18 Q50 34 56 18 L66 18 Q66 36 78 40 V82 H22 V40 Q34 36 34 18 Z') + line('M50 36 V80', 4, D) + line('M28 56 H44 M56 56 H72 M28 68 H44 M56 68 H72', 5, G),
};


const ell = (x, y, rx, ry, c = I, rot = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" transform="rotate(${rot} ${x} ${y})"/>`;
const box = (x, y, w, h, c = I, r = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const bat = (y = 0, c = I) => `<g transform="translate(0 ${y})">${fill('M50 40 L44 32 L43 44 Q30 30 12 34 Q22 42 20 56 Q28 50 34 58 Q40 52 44 62 L50 70 L56 62 Q60 52 66 58 Q72 50 80 56 Q78 42 88 34 Q70 30 57 44 L56 32 Z', c)}${dot(46, 47, 2.5, R)}${dot(54, 47, 2.5, R)}</g>`;
const moon = (c = G) => fill('M58 16 A34 34 0 1 0 84 62 A27 27 0 1 1 58 16 Z', c);

/** [B, C] seçenekleri. */
const MORE = {
  koylu: [
    // köy evi
    fill('M16 50 L50 20 L84 50 L76 50 L76 80 H24 V50 Z') + box(43, 58, 14, 22, D, 2) + box(31, 52, 9, 9, G, 1) + box(60, 52, 9, 9, G, 1),
    // yaba
    line('M50 84 V44', 7, G) + line('M32 18 V38 Q32 46 50 46 Q68 46 68 38 V18', 6) + line('M50 18 V44', 6),
  ],
  doktor: [
    // kalp ve artı
    fill('M50 82 Q18 58 20 40 Q22 24 36 24 Q46 24 50 35 Q54 24 64 24 Q78 24 80 40 Q82 58 50 82 Z') + fill('M45 36 H55 V44 H63 V54 H55 V62 H45 V54 H37 V44 H45 Z', R),
    // doktor çantası
    line('M40 36 V28 Q40 24 44 24 H56 Q60 24 60 28 V36', 5, G) + box(18, 36, 64, 44, I, 8) + fill('M45 45 H55 V53 H63 V63 H55 V71 H45 V63 H37 V53 H45 Z', R),
  ],
  kahin: [
    // üçüncü göz
    fill('M50 16 L86 78 H14 Z') + fill('M30 58 Q50 40 70 58 Q50 76 30 58 Z', D) + dot(50, 58, 8, G) + line('M50 8 V4 M24 24 L20 19 M76 24 L80 19', 4, G),
    // ay ve yıldız falı
    moon() + fill('M62 40 L66 50 L77 51 L69 58 L72 69 L62 63 L52 69 L55 58 L47 51 L58 50 Z'),
  ],
  dedektif: [
    // avcı şapkası
    fill('M24 58 Q24 24 50 24 Q76 24 76 58 Z') + fill('M10 62 Q24 52 34 60 H66 Q76 52 90 62 Q78 70 66 66 H34 Q22 70 10 62 Z', G) + line('M38 30 Q34 44 36 58 M62 30 Q66 44 64 58', 3, D) + dot(50, 23, 5, G),
    // parmak izi
    line('M30 70 Q24 58 27 46 Q32 24 52 24 Q74 26 74 50 Q74 62 70 74', 5) + line('M39 78 Q34 62 36 49 Q40 35 52 35 Q64 36 64 50 Q64 66 59 80', 5) + line('M49 82 Q46 66 46 51 Q47 45 52 46 Q55 47 54 54 Q54 68 50 82', 5),
  ],
  gozcu: [
    // dürbün (uzun)
    `<g transform="rotate(-28 50 50)">${box(16, 40, 30, 20, G, 3)}${box(44, 36, 26, 28, I, 3)}${box(68, 31, 16, 38, G, 3)}${line('M44 36 V64 M68 31 V69', 3, D)}</g>`,
    // baykuş
    fill('M24 30 L32 18 L40 27 Q50 23 60 27 L68 18 L76 30 Q82 70 50 84 Q18 70 24 30 Z') + dot(38, 44, 12, D) + dot(62, 44, 12, D) + dot(38, 44, 6, G) + dot(62, 44, 6, G) + fill('M45 56 H55 L50 66 Z', G),
  ],
  izsurucu: [
    // pati izi
    ell(50, 64, 18, 15) + ell(27, 46, 7, 10, I, -25) + ell(41, 30, 7, 11, I, -8) + ell(59, 30, 7, 11, I, 8) + ell(73, 46, 7, 10, I, 25),
    // pusula
    ring(50, 50, 30, 5) + fill('M50 26 L58 50 H42 Z', R) + fill('M50 74 L42 50 H58 Z') + dot(50, 50, 4, G) + line('M50 14 V20 M50 80 V86 M14 50 H20 M80 50 H86', 4, G),
  ],
  tuzakci: [
    // ağ
    line('M20 24 L80 76 M20 44 L60 80 M38 20 L80 56 M80 24 L20 76 M80 44 L40 80 M62 20 L20 56', 3.5) + ring(50, 50, 32, 5, G) + [[20, 24], [80, 24], [20, 76], [80, 76]].map(([x, y]) => dot(x, y, 5, G)).join(''),
    // ip ilmekli kapan
    ring(52, 62, 22, 7, G) + line('M52 40 Q52 24 30 16', 6, G) + box(46, 36, 12, 12, I, 3) + fill('M46 62 L56 54 L54 62 L62 62 L50 74 L52 66 Z', R),
  ],
  muhafiz: [
    // miğfer
    fill('M24 80 V46 Q24 18 50 18 Q76 18 76 46 V80 H60 V60 H40 V80 Z') + box(30, 44, 40, 8, D, 2) + box(47, 44, 6, 26, D, 2) + line('M50 18 Q52 8 66 10', 6, R),
    // çapraz mızraklar
    line('M22 80 L72 30 M78 80 L28 30', 6, G) + fill('M84 18 L64 26 L76 38 Z') + fill('M16 18 L36 26 L24 38 Z') + fill('M38 46 H62 V60 Q60 72 50 78 Q40 72 38 60 Z'),
  ],
  avci: [
    // çifte tüfek çapraz
    line('M20 76 L70 26 M30 80 L78 32', 7) + line('M20 76 L14 88 M30 80 L24 90', 10, G) + ring(32, 32, 16, 5, R) + line('M32 10 V22 M32 42 V54 M10 32 H22 M42 32 H54', 4, R),
    // geyik boynuzu
    line('M44 66 Q22 58 22 24 M27 46 L14 34 M23 34 L34 24', 6) + line('M56 66 Q78 58 78 24 M73 46 L86 34 M77 34 L66 24', 6) + fill('M38 62 Q50 54 62 62 L56 82 Q50 88 44 82 Z', G),
  ],
  muhtar: [
    // tokmak
    `<g transform="rotate(-40 50 42)">${box(26, 30, 48, 24, I, 6)}${box(34, 30, 6, 24, G, 0)}${box(60, 30, 6, 24, G, 0)}${box(46, 52, 8, 36, G, 3)}</g>` + box(20, 78, 36, 9, I, 3),
    // iki oy
    box(16, 30, 40, 48, I, 5) + box(42, 20, 40, 48, G, 5) + line('M50 44 L58 52 L74 32', 7, D) + line('M26 56 L33 63 L40 52', 5, D),
  ],
  vampir: [bat(), moon(R) + bat(10)],
  lider: [
    // taçlı yarasa
    fill('M32 34 L30 16 L41 26 L50 12 L59 26 L70 16 L68 34 Z', G) + bat(14),
    // kadeh
    fill('M26 20 H74 Q74 52 54 56 V72 H68 V82 H32 V72 H46 V56 Q26 52 26 20 Z', G) + fill('M31 30 H69 Q66 48 50 50 Q34 48 31 30 Z', R) + fill('M36 20 L40 10 L44 20 Z M56 20 L60 10 L64 20 Z'),
  ],
  engelleyici: [
    // zincir
    `<g transform="rotate(-45 50 50)" fill="none" stroke-width="7"><rect x="8" y="40" width="34" height="20" rx="10" stroke="${I}"/><rect x="33" y="40" width="34" height="20" rx="10" stroke="${G}"/><rect x="58" y="40" width="34" height="20" rx="10" stroke="${I}"/></g>`,
    // dur eli
    fill('M32 84 Q22 66 16 50 Q22 44 30 54 V26 Q35 20 40 26 V44 H42 V20 Q47 14 52 20 V44 H54 V24 Q59 18 64 24 V46 H66 V32 Q71 26 76 32 V62 Q74 76 66 84 Z') + line('M24 24 L78 78', 7, R),
  ],
  soytari: [
    // gülen maske
    fill('M24 24 Q50 16 76 24 Q78 68 50 84 Q22 68 24 24 Z') + fill('M32 40 Q39 32 46 40 Q39 38 32 40 Z M54 40 Q61 32 68 40 Q61 38 54 40 Z', D) + fill('M32 56 Q50 66 68 56 Q62 74 50 74 Q38 74 32 56 Z', D) + fill('M39 44 L43 50 L39 56 L35 50 Z', R),
    // joker kartı
    `<g transform="rotate(-10 50 50)">${box(28, 16, 44, 66, I, 7)}${fill('M50 30 L58 44 L72 40 L62 56 H38 L28 40 L42 44 Z', R)}${box(38, 59, 24, 6, G, 2)}${dot(50, 73, 4, D)}</g>`,
  ],
  bombaci: [
    // dinamit
    box(28, 36, 14, 46, R, 4) + box(43, 36, 14, 46, R, 4) + box(58, 36, 14, 46, R, 4) + box(26, 52, 48, 9, D, 2) + line('M50 36 Q50 18 68 20', 4, I) + fill('M72 10 L75 18 L84 20 L76 24 L74 32 L69 24 L61 22 L69 18 Z', G),
    // saatli bomba
    box(18, 42, 64, 40, I, 8) + dot(50, 62, 15, D) + line('M50 62 V52 M50 62 L58 66', 4, G) + line('M30 42 Q28 24 46 26 M70 42 Q74 22 56 20', 4, G) + dot(52, 22, 6, R),
  ],
  katil: [
    // satır
    `<g transform="rotate(-35 50 50)">${fill('M14 30 H66 V56 Q40 62 14 52 Z')}${dot(24, 40, 4, D)}${box(64, 36, 26, 12, G, 4)}</g>` + fill('M30 66 Q38 78 30 84 Q22 78 30 66 Z', R),
    // kuru kafa
    fill('M50 16 Q80 18 80 46 Q80 60 68 66 V80 H32 V66 Q20 60 20 46 Q20 18 50 16 Z') + ell(37, 46, 9, 11, D) + ell(63, 46, 9, 11, D) + fill('M50 54 L56 66 H44 Z', D) + line('M42 80 V72 M50 80 V72 M58 80 V72', 3.5, D),
  ],
  hayatta: [
    // can simidi
    ring(50, 50, 25, 16) + [45, 135, 225, 315].map((a) => `<path d="M50 25 A25 25 0 0 1 66 31" fill="none" stroke="${R}" stroke-width="16" transform="rotate(${a - 20} 50 50)"/>`).join(''),
    // mum (sönmeyen ışık)
    fill('M50 12 Q66 30 50 44 Q34 30 50 12 Z', G) + fill('M50 24 Q57 34 50 40 Q43 34 50 24 Z', R) + box(39, 46, 22, 34, I, 4) + box(28, 78, 44, 8, G, 4) + fill('M39 50 Q45 62 50 52 V46 H39 Z', G),
  ],
};

/** İkinci tur: D, E, F (tuzakçı yeni; vampir ve lider A'ya yakın). */
const lips = (y = 0) => `<g transform="translate(0 ${y})">${fill('M16 46 Q32 28 50 38 Q68 28 84 46 Q68 42 50 48 Q32 42 16 46 Z', R)}${fill('M31 44 L45 46 L37 76 Z')}${fill('M55 46 L69 44 L63 76 Z')}</g>`;
const maw = (y = 0) => `<g transform="translate(0 ${y})">${fill('M18 44 Q50 30 82 44 Q76 82 50 84 Q24 82 18 44 Z', D)}${fill('M24 44 Q50 36 76 44 L74 50 Q50 44 26 50 Z')}${fill('M31 47 L43 47 L37 70 Z')}${fill('M57 47 L69 47 L63 70 Z')}${fill('M37 79 Q50 66 63 79 Q50 86 37 79 Z', R)}</g>`;
const bigFangs = (y = 0) => `<g transform="translate(0 ${y})">${fill('M18 34 Q50 24 82 34 L80 46 Q50 38 20 46 Z')}${fill('M24 44 L44 42 Q42 64 32 82 Q24 64 24 44 Z')}${fill('M56 42 L76 44 Q76 64 68 82 Q58 64 56 42 Z')}${fill('M32 84 Q37 92 32 95 Q27 92 32 84 Z', R)}</g>`;
const crown = (y = 0) => `<g transform="translate(0 ${y})">${fill('M26 34 L20 10 L37 23 L50 6 L63 23 L80 10 L74 34 Z', G)}${dot(50, 26, 4, R)}${dot(34, 28, 3, D)}${dot(66, 28, 3, D)}</g>`;
MORE.vampir.push(lips(-6), maw(-6), bigFangs(-8));
MORE.lider.push(crown() + lips(8), crown() + maw(6), crown(-2) + `<g transform="translate(50 62) scale(0.78) translate(-50 -58)">${bigFangs()}</g>`);
MORE.tuzakci.push(
  // açık kapan (üstten): dişli çember, basma plakası, zincir
  ring(45, 45, 31, 5) + [0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((a) => `<path d="M40 16 L45 31 L50 16 Z" fill="${I}" transform="rotate(${a} 45 45)"/>`).join('') + dot(45, 45, 7, R) + ring(71, 71, 5, 3.5, G) + ring(78, 78, 5, 3.5, G) + ring(85, 85, 5, 3.5, G),
  // kafes
  ring(50, 16, 6, 4, G) + fill('M20 46 Q24 22 50 22 Q76 22 80 46 Z') + box(18, 74, 64, 10, G, 4) + line('M24 46 V74 M37 44 V74 M50 44 V74 M63 44 V74 M76 46 V74', 5),
  // tahtayla çivilenmiş kapı
  fill('M28 84 V34 Q28 16 50 16 Q72 16 72 34 V84 Z') + dot(63, 52, 3.5, D) + line('M18 36 L82 68 M82 36 L18 68', 11, G) + [[24, 39], [76, 65], [76, 39], [24, 65]].map(([x, y]) => dot(x, y, 3, D)).join(''),
);

/** Seçilen seçenek: 0 = A, 1 = B, 2 = C, 3 = D, 4 = E, 5 = F. */
const PICK = { doktor: 2, engelleyici: 1, tuzakci: 3, vampir: 4, lider: 4 };
const symbol = (id, v) => (v === 0 ? SYMBOLS[id] : MORE[id][v - 1]);

const TEAM = { koy: '#2f4d7a', vampir: '#7c1426', tarafsiz: '#4b2f63' };
const TEAM_OF = { vampir: 'vampir', lider: 'vampir', engelleyici: 'vampir', soytari: 'tarafsiz', bombaci: 'tarafsiz', katil: 'tarafsiz', hayatta: 'tarafsiz' };

const svg = (id, v = PICK[id] ?? 0, size = 192) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">
<circle cx="50" cy="50" r="48" fill="${D}"/><circle cx="50" cy="50" r="47" fill="none" stroke="${G}" stroke-width="3"/>
<circle cx="50" cy="50" r="42" fill="${TEAM[TEAM_OF[id] ?? 'koy']}"/>
<g transform="translate(50 50) scale(0.8) translate(-50 -50)">${symbol(id, v)}</g></svg>`;

const NAMES = {
  koylu: 'Köylü', doktor: 'Doktor', kahin: 'Kahin', dedektif: 'Dedektif', gozcu: 'Gözcü', izsurucu: 'İz Sürücü', tuzakci: 'Tuzakçı', muhafiz: 'Muhafız', avci: 'Avcı', muhtar: 'Muhtar',
  vampir: 'Vampir', lider: 'Vampir Lideri', engelleyici: 'Engelleyici', soytari: 'Soytarı', bombaci: 'Bombacı', katil: 'Seri Katil', hayatta: 'Hayatta Kalan',
};

/** İkinci tur seçim sayfası: A ve yeni D, E, F. */
async function sheets(page, dir) {
  const ids = Object.keys(SYMBOLS);
  await page.setViewportSize({ width: 800, height: 100 });
  await page.setContent(`<body style="margin:0;padding:18px;background:#150c1d;color:#f4e9da;font-family:serif">
<div style="font-size:30px;font-weight:bold;margin-bottom:8px">Yeni seçenekler</div>
<div style="display:flex;margin-left:180px;font-size:24px;font-weight:bold;color:#e9bd5f">${['A', 'D', 'E', 'F'].map((l) => `<div style="width:148px;text-align:center">${l}</div>`).join('')}</div>
${['tuzakci', 'vampir', 'lider'].map((id) => `<div style="display:flex;align-items:center;border-top:1px solid #5e3552;padding:8px 0"><div style="width:180px;font-size:23px;font-weight:bold">${ids.indexOf(id) + 1}. ${NAMES[id]}</div>${[0, 3, 4, 5].map((v) => `<div style="width:148px;text-align:center">${svg(id, v, 132)}</div>`).join('')}</div>`).join('')}
<div style="display:flex;align-items:center;border-top:1px solid #5e3552;padding:8px 0"><div style="width:180px;font-size:23px;font-weight:bold">16. ${NAMES.katil}</div><div style="width:148px;text-align:center">${svg('katil', 0, 132)}</div><div style="font-size:22px;color:#e9bd5f;padding-left:16px">hançer hali (oyuna eklendi)</div></div>
</body>`);
  fs.writeFileSync(`${dir}/rol-sembolleri-yeni.png`, await page.screenshot({ fullPage: true }));
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 192, height: 192 } });
  for (const id of Object.keys(SYMBOLS)) {
    await p.setContent(`<body style="margin:0">${svg(id)}</body>`);
    fs.writeFileSync(`${__dirname}/../assets/roles/${id}.png`, await p.screenshot({ omitBackground: true }));
  }
  // Seçim sayfaları yalnızca klasör verilirse çizilir.
  if (process.argv[2]) await sheets(p, process.argv[2]);
  await b.close();
})();
