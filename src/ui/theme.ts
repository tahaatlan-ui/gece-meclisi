import { useColorScheme } from 'react-native';

const dark = {
  isDark: true,
  bg: '#0e0b14',
  card: '#1a1524',
  text: '#ece6f5',
  muted: '#9a90ad',
  accent: '#c4283d',
  border: '#332a45',
};

const light: typeof dark = {
  isDark: false,
  bg: '#f3eee4',
  card: '#fffaf1',
  text: '#241b2e',
  muted: '#6b6075',
  accent: '#9e1b2f',
  border: '#d8cdbd',
};

export type Theme = typeof dark;

/** Telefonun ayarı değişince ekran kendiliğinden güncellenir. */
export function useTheme(): Theme {
  return useColorScheme() === 'light' ? light : dark;
}
