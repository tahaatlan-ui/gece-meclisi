export const CHARACTER_IDS = [
  'ilgaz', 'nesrin', 'boran', 'mina', 'sarp', 'efsun',
  'deniz', 'tuna', 'lal', 'yaman', 'ayaz', 'gunes',
] as const;

export type CharacterId = (typeof CHARACTER_IDS)[number];
