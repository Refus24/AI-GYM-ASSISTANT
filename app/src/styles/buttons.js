// Buttons.
import { StyleSheet } from 'react-native';
import { colors } from '../theme';

export const buttons = StyleSheet.create({
  buttonRow: { flexDirection: 'row', gap: 10 },
  buttonPrimary: {
    backgroundColor: colors.lime,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.lime,
  },
  buttonPrimaryText: { color: '#0b1204', fontWeight: '800', fontSize: 16 },
  buttonSaved: { backgroundColor: 'transparent' },
  buttonGhost: {
    borderWidth: 1.5,
    borderColor: '#2a3550',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonGhostText: { color: colors.text, fontWeight: '800', fontSize: 15 },
  buttonLogout: {
    borderWidth: 1.5,
    borderColor: 'rgba(248,113,113,0.5)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonLogoutText: { color: colors.red, fontWeight: '800', fontSize: 15 },
});
