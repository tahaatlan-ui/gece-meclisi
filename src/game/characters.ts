// Karakter görünümü beş parçadan oluşur; ağda "şapka.maske.üst.alt.ayakkabı" sıra numaraları gider.
export const LOOK_PARTS = ['hat', 'mask', 'top', 'bottom', 'shoes'] as const;
export type LookPart = (typeof LOOK_PARTS)[number];
export type Look = Record<LookPart, number>;

/** Her parçadaki seçenek sayısı (şapka ve maskede 0 = yok). */
export const LOOK_COUNTS: Look = { hat: 20, mask: 20, top: 20, bottom: 20, shoes: 20 };

/**
 * Seçim ekranındaki sıra (sıra numarası → kayıtlı numara). Dört sütunlu ızgarada her satır bir renk ailesidir,
 * böylece aynı satırdaki şapka, maske, üst, alt ve ayakkabı renkçe birbirine uyar:
 * 1 kırmızı/bordo, 2 turuncu/sarı/kahve, 3 yeşil, 4 mavi/turkuaz, 5 mor/pembe/krem.
 * Kayıtlı numaralar değişmez; yalnızca ekrandaki yerleri bu listeye göre dizilir.
 */
export const LOOK_ORDER: Record<LookPart, number[]> = {
  hat: [0, 5, 10, 18, 1, 2, 8, 11, 6, 12, 14, 16, 3, 7, 9, 19, 4, 13, 15, 17],
  mask: [0, 3, 6, 10, 2, 8, 9, 11, 12, 14, 15, 16, 5, 4, 17, 18, 1, 13, 7, 19],
  top: [4, 7, 10, 2, 0, 6, 8, 17, 1, 14, 19, 11, 5, 9, 15, 18, 3, 12, 13, 16],
  bottom: [2, 5, 12, 13, 0, 7, 11, 14, 3, 9, 15, 16, 1, 6, 8, 17, 4, 10, 18, 19],
  shoes: [1, 6, 10, 11, 0, 2, 3, 8, 7, 12, 13, 14, 5, 15, 16, 17, 4, 9, 18, 19],
};

export type CharacterId = string;

export const lookCode = (look: Look): CharacterId => LOOK_PARTS.map((p) => look[p]).join('.');

export function parseLook(code: unknown): Look | null {
  if (typeof code !== 'string') return null;
  const n = code.split('.');
  if (n.length !== LOOK_PARTS.length) return null;
  const look = {} as Look;
  for (let i = 0; i < LOOK_PARTS.length; i++) {
    const part = LOOK_PARTS[i], value = Number(n[i]);
    if (!/^\d{1,2}$/.test(n[i]) || value >= LOOK_COUNTS[part]) return null;
    look[part] = value;
  }
  return look;
}

export function randomLook(random: () => number = Math.random): CharacterId {
  const pick = (part: LookPart) => Math.floor(random() * LOOK_COUNTS[part]);
  // Herkes maskeli görünmesin: yarı yarıya maskesiz.
  return lookCode({ hat: pick('hat'), mask: random() < 0.5 ? 0 : pick('mask'), top: pick('top'), bottom: pick('bottom'), shoes: pick('shoes') });
}

/** Odaya girene verilen hazır görünümler; üst renkleri birbirinden ayrıdır. */
export const DEFAULT_LOOKS: CharacterId[] = [
  '1.0.0.0.0', '6.0.1.3.0', '0.8.2.0.7', '7.0.3.6.6', '2.0.4.2.0', '5.0.7.1.1',
  '3.4.5.10.3', '9.0.6.11.2', '8.0.16.4.8', '10.3.8.2.1', '12.0.9.5.9', '4.0.10.8.4',
];
