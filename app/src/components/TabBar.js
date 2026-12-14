// The bottom tabs. The pill follows the swipe, and the bar hides while the keyboard is open.
import React, { useEffect, useState } from 'react';
import { Animated, Keyboard, Pressable, Text } from 'react-native';
import { PAGES } from '../constants';
import { styles } from '../styles';
import { USE_NATIVE_DRIVER, useAnimatedValue } from './animation';

export function TabBar({ pager, width }) {
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const hidden = useAnimatedValue(0);

  useEffect(() => {
    const onShow = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const onHide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);

  useEffect(() => {
    Animated.timing(hidden, {
      toValue: keyboardOpen ? 1 : 0,
      duration: 180,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [keyboardOpen, hidden]);

  const tabWidth = (width - 24 - 16) / PAGES.length;
  const pillX = pager.scrollX.interpolate({
    inputRange: [0, width * (PAGES.length - 1)],
    outputRange: [0, tabWidth * (PAGES.length - 1)],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View
      pointerEvents={keyboardOpen ? 'none' : 'auto'}
      style={[
        styles.tabs,
        {
          opacity: hidden.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [
            { translateY: hidden.interpolate({ inputRange: [0, 1], outputRange: [0, 40] }) },
          ],
        },
      ]}
    >
      <Animated.View
        style={[styles.tabPill, { width: tabWidth, transform: [{ translateX: pillX }] }]}
      />
      {PAGES.map((label, i) => (
        <Pressable
          key={label}
          onPress={() => pager.goTo(i)}
          style={[styles.tab, { width: tabWidth }]}
        >
          <Text style={[styles.tabText, pager.page === i && styles.tabTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </Animated.View>
  );
}
