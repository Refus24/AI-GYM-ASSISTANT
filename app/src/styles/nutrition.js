// Nutrition page: small tiles, rings, macro bars, meals.
import { StyleSheet } from 'react-native';
import { colors } from '../theme';

export const nutrition = StyleSheet.create({
  twoColumns: { flexDirection: 'row', marginBottom: 14, gap: 12 },
  mini: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 14,
    minWidth: 0,
  },
  miniLabel: { color: colors.muted, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6 },
  miniValue: { color: colors.text, fontSize: 24, fontWeight: '800', marginTop: 4 },
  miniSub: { color: colors.muted, fontSize: 12, marginTop: 4 },

  ringNumber: { color: colors.text, fontSize: 30, fontWeight: '800' },
  ringSub: { color: colors.muted, fontSize: 12 },
  macroTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  macroName: { color: colors.text, fontSize: 13, fontWeight: '800' },
  macroValue: { color: colors.muted, fontSize: 11.5 },
  macroTrack: { height: 8, borderRadius: 6, backgroundColor: '#0b111d', overflow: 'hidden' },
  meal: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  mealName: { color: colors.text, fontSize: 17, fontWeight: '800' },
  mealDesc: { color: colors.muted, fontSize: 14, marginTop: 3 },
  mealKcal: { color: colors.text, fontSize: 18, fontWeight: '800' },
  mealUnit: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  tip: {
    borderWidth: 1,
    borderColor: 'rgba(163,230,53,0.75)',
    backgroundColor: 'rgba(163,230,53,0.09)',
    borderRadius: 18,
    padding: 16,
    minHeight: 90,
  },
  tipLabel: { color: colors.lime, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  tipText: { color: colors.text, fontSize: 18, fontWeight: '800', lineHeight: 25, marginTop: 6 },
  demo: { color: colors.dim, fontSize: 12, textAlign: 'center', marginTop: 10 },
});
