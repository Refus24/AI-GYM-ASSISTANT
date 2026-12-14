// Screen, header, cards and hints.
import { StyleSheet } from 'react-native';
import { colors } from '../theme';

export const base = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },

  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  kicker: { color: colors.muted, fontSize: 13 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 2 },

  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
  },
  cardLabel: {
    color: colors.lime,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  limeSmall: { color: colors.lime, fontWeight: '800', fontSize: 12, letterSpacing: 0.5 },
  hint: { color: colors.dim, fontSize: 12, textAlign: 'center', marginTop: 10, lineHeight: 17 },
  tapHint: { color: colors.dim, fontSize: 12, marginBottom: 8, marginHorizontal: 2 },
});
