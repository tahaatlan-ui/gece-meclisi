import { Platform, useColorScheme } from 'react-native';

/** Başlıklarda kullanılan tırnaklı yazı (telefonda hazır bulunur). */
export const SERIF = Platform.OS === 'ios' ? 'Georgia' : 'serif';

// Karanlık: mor gece, kan kırmızısı ve eski altın. Aydınlık: parşömen, şarap ve altın.
const dark = {
  isDark: true,
  bg: '#150c1d',
  card: '#261530',
  text: '#f4e9da',
  muted: '#b39bab',
  accent: '#f0536a',
  border: '#5e3552',
  gold: '#e6b85c',
  primary: '#97192f',
  onPrimary: '#ffefcc',
};

const light: typeof dark = {
  isDark: false,
  bg: '#f2e2bf',
  card: '#fff4da',
  text: '#3b1b22',
  muted: '#84614f',
  accent: '#a01d33',
  border: '#c49a5a',
  gold: '#a8741f',
  primary: '#8e1b31',
  onPrimary: '#fff0cc',
};

export type Theme = typeof dark;

/** Telefonun ayarı değişince ekran kendiliğinden güncellenir. */
export function useTheme(): Theme {
  return useColorScheme() === 'light' ? light : dark;
}
