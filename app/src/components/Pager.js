// The four pages side by side; the neighbours fade and shrink while swiping.
import React from 'react';
import { Animated, ScrollView } from 'react-native';
import { PAGES } from '../constants';
import { TOP } from '../theme';

export function Pager({ pager, width, height, children }) {
  const { ref, scrollX, onScroll } = pager;
  return (
    <Animated.ScrollView
      ref={ref}
      horizontal
      pagingEnabled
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
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingTop: TOP, paddingHorizontal: 20, paddingBottom: 150 }}
            >
              {screen}
            </ScrollView>
          </Animated.View>
        );
      })}
    </Animated.ScrollView>
  );
}
