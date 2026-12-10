import { Platform, StatusBar } from 'react-native';

// Dark theme with a lime accent.
export const colors = {
  bg: '#090d15',
  card: '#101725',
  row: '#0c1220',
  line: '#1b2435',
  text: '#f4f6fb',
  muted: '#8a93a8',
  dim: '#566079',
  lime: '#a3e635',
  cyan: '#38bdf8',
  orange: '#f59e0b',
  red: '#f87171',
};

export const TOP = Platform.OS === 'ios' ? 58 : (StatusBar.currentHeight || 24) + 18;
