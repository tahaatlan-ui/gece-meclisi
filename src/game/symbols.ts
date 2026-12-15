/** Renk körü modunda her oyuncunun adının yanına konan ayrı sembol. */
const SYMBOLS = ['●', '▲', '■', '◆', '★', '✚', '⬟', '♥', '☾', '☀', '✿', '♠'];

/** Kimlikler sayı sırasına dizilir; böylece aynı odada herkesin sembolü ayrı ve oyun boyunca sabit kalır. */
export function symbolMap(ids: string[]): Record<string, string> {
  const order = [...ids].sort((a, b) => (parseInt(a.slice(1), 10) || 0) - (parseInt(b.slice(1), 10) || 0));
  return Object.fromEntries(order.map((id, i) => [id, SYMBOLS[i % SYMBOLS.length]]));
}
