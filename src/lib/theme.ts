import { useColorScheme } from 'react-native';

const light = {
  background: '#F2F2F7',
  card: '#FFFFFF',
  text: '#111111',
  textSecondary: '#6B6B70',
  textTertiary: '#A0A0A6',
  border: '#E3E3E8',
  primary: '#3E7BFA',
  primarySoft: '#E6EEFF',
  danger: '#E5484D',
  success: '#30A46C',
  warning: '#E08A00',
  input: '#F2F2F7',
  overlay: 'rgba(0,0,0,0.04)',
};

const dark: typeof light = {
  background: '#000000',
  card: '#1C1C1E',
  text: '#F5F5F7',
  textSecondary: '#A1A1A6',
  textTertiary: '#6C6C70',
  border: '#2C2C2E',
  primary: '#5B8FFF',
  primarySoft: '#1A2747',
  danger: '#FF6369',
  success: '#3DD68C',
  warning: '#FFB224',
  input: '#2C2C2E',
  overlay: 'rgba(255,255,255,0.06)',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const radius = { card: 26, tile: 22, pill: 999 };
