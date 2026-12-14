// In a browser the app is a phone-width column on a dark page. Importing this sets that up.
import { Platform, StyleSheet } from 'react-native';

export const WEB_WIDTH = 460;

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const bg = 'radial-gradient(60% 40% at 20% 20%, rgba(132,204,22,0.10), transparent), #05070c';
  document.documentElement.style.background = '#05070c';
  document.body.style.background = bg;
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
}

export const webColumn =
  Platform.OS === 'web'
    ? StyleSheet.create({
        column: {
          width: '100%',
          maxWidth: WEB_WIDTH,
          alignSelf: 'center',
          marginLeft: 'auto',
          marginRight: 'auto',
          height: '100vh',
        },
      }).column
    : null;
