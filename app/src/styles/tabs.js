// Bottom tab bar.
import { Platform, StyleSheet } from 'react-native';
import { colors } from '../theme';

export const tabs = StyleSheet.create({
  tabs: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: Platform.OS === 'ios' ? 28 : 16,
    flexDirection: 'row',
    padding: 8,
    backgroundColor: 'rgba(16,23,37,0.96)',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 26,
  },
  tabPill: {
    position: 'absolute',
    left: 8,
    top: 8,
    bottom: 8,
    borderRadius: 20,
    backgroundColor: colors.lime,
  },
  tab: { paddingVertical: 12, alignItems: 'center' },
  tabText: { color: colors.muted, fontWeight: '800', fontSize: 13 },
  tabTextOn: { color: '#0b1204' },
});
