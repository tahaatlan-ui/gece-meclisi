// Karakter görünümü beş parçadan oluşur; ağda "şapka.maske.üst.alt.ayakkabı" sıra numaraları gider.
export const LOOK_PARTS = ['hat', 'mask', 'top', 'bottom', 'shoes'] as const;
export type LookPart = (typeof LOOK_PARTS)[number];
export type Look = Record<LookPart, number>;

/** Her parçadaki seçenek sayısı (şapka ve maskede 0 = yok). */
export const LOOK_COUNTS: Look = { hat: 21, mask: 14, top: 20, bottom: 12, shoes: 10 };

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
