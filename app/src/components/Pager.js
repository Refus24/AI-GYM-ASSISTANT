// The four pages side by side; the neighbours fade and shrink while swiping.
import React from 'react';
import { Animated, Platform, ScrollView } from 'react-native';
import { PAGES } from '../constants';
import { TOP } from '../theme';

export function Pager({ pager, width, height, children }) {
  const { ref, scrollX, onScroll } = pager;
  return (
    <Animated.ScrollView
      ref={ref}
      horizontal
      pagingEnabled
      // Swiping sideways fought with scrolling up and down on phones. The tab bar switches pages instead.
      scrollEnabled={false}
      bounces={false}
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={onScroll}
      keyboardShouldPersistTaps="handled"
      decelerationRate="fast"
    >
      {React.Children.toArray(children).map((screen, i) => {
        const range = [(i - 1) * width, i * width, (i + 1) * width];
        const fade = (side, middle) =>
          scrollX.interpolate({
            inputRange: range,
            outputRange: [side, middle, side],
            extrapolate: 'clamp',
          });
        return (
          <Animated.View
            key={PAGES[i]}
            style={{
              width,
              height,
              opacity: fade(0.25, 1),
              transform: [{ scale: fade(0.92, 1) }],
            }}
          >
            <ScrollView
              style={{ flex: 1 }}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              // in a browser the scroll bar is visible so a mouse can drag it
              showsVerticalScrollIndicator={Platform.OS === 'web'}
              contentContainerStyle={{ paddingTop: TOP, paddingHorizontal: 22, paddingBottom: 160 }}
            >
              {screen}
            </ScrollView>
          </Animated.View>
        );
      })}
    </Animated.ScrollView>
  );
}
