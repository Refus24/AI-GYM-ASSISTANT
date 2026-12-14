// Splash screen.
import { StyleSheet } from 'react-native';
import { colors } from '../theme';

export const splash = StyleSheet.create({
  splash: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  logo: {
    width: 74,
    height: 74,
    borderRadius: 20,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
  },
  logoText: { color: '#0b1204', fontSize: 30, fontWeight: '900' },
  splashTitle1: { color: colors.text, fontSize: 42, fontWeight: '800' },
  splashTitle2: { color: colors.lime, fontSize: 42, fontWeight: '800', marginTop: -4 },
  splashSub: {
    color: colors.muted,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 18,
    lineHeight: 23,
  },
});
