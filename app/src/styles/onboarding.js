// Onboarding steps.
import { StyleSheet } from 'react-native';
import { colors } from '../theme';

export const onboarding = StyleSheet.create({
  onboarding: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, zIndex: 20 },
  dots: { flexDirection: 'row', gap: 6, marginBottom: 28 },
  stepDot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#1f2a40' },
  logoSmall: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  logoSmallText: { color: '#0b1204', fontSize: 22, fontWeight: '900' },
  onboardingTitle: { color: colors.text, fontSize: 32, fontWeight: '800', lineHeight: 38 },
  onboardingSub: {
    color: colors.muted,
    fontSize: 15,
    marginTop: 8,
    marginBottom: 22,
    lineHeight: 21,
  },
  onboardingInput: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  onboardingLink: { alignItems: 'center', paddingVertical: 14, marginTop: 6 },
  onboardingLinkText: { color: colors.muted, fontWeight: '700', fontSize: 14 },
});
