import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text } from 'react-native';
import { Circle, Path } from 'react-native-svg';
import { fmtInt } from '../utils/format';

// In the browser there is no native animation driver, and react-native-svg must not receive
// the 'collapsable' prop that Animated adds (it would end up as an invalid DOM attribute).
export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// One Animated.Value per component, created on the first render and kept for its lifetime.
// (React Native's own useAnimatedValue is not available in react-native-web.)
export function useAnimatedValue(initial) {
  const [value] = useState(() => new Animated.Value(initial));
  return value;
}

// react-native-svg on the web must not receive the 'collapsable' prop that Animated adds
const noCollapse = (Comp) => {
  const Wrapped = React.forwardRef(({ collapsable, ...props }, ref) => (
    <Comp ref={ref} {...props} />
  ));
  Wrapped.displayName = `NoCollapse(${Comp.displayName || Comp.name || 'Component'})`;
  return Wrapped;
};

export const AnimatedPath = Animated.createAnimatedComponent(
  Platform.OS === 'web' ? noCollapse(Path) : Path,
);

export const AnimatedCircle = Animated.createAnimatedComponent(
  Platform.OS === 'web' ? noCollapse(Circle) : Circle,
);

// Animation helpers shared by the screens.

export function useTween(target, active, duration = 900, delay = 0) {
  const anim = useAnimatedValue(0);
  const was = useRef(false);
  useEffect(() => {
    if (!active) {
      was.current = false;
      return undefined;
    }
    if (!was.current) anim.setValue(0);
    was.current = true;
    const tween = Animated.timing(anim, {
      toValue: target,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    tween.start();
    return () => tween.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the target or visibility changes
  }, [target, active, anim]);
  return anim;
}

export function CountUp({ value, active, style, prefix = '', suffix = '', format = fmtInt }) {
  const anim = useTween(value, active, 1000);
  const [txt, setTxt] = useState(format(0));
  useEffect(() => {
    const id = anim.addListener(({ value: n }) => setTxt(format(n)));
    return () => anim.removeListener(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- subscribe once; format is a fixed function
  }, [anim]);
  return (
    <Text style={style}>
      {prefix}
      {txt}
      {suffix}
    </Text>
  );
}

export function Reveal({ active, delay = 0, children, style }) {
  const anim = useAnimatedValue(0);
  useEffect(() => {
    if (!active) return undefined;
    anim.setValue(0);
    const tween = Animated.timing(anim, {
      toValue: 1,
      duration: 520,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    tween.start();
    return () => tween.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play again only when it becomes visible
  }, [active, anim]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: anim,
          transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function usePop(trigger, from = 0.94) {
  const pop = useAnimatedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.setValue(from);
    Animated.spring(pop, {
      toValue: 1,
      bounciness: 14,
      speed: 12,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pop only when the trigger changes
  }, [trigger, pop]);
  return pop;
}

export function PressableScale({
  onPress,
  onLongPress,
  style,
  wrapStyle,
  children,
  to = 0.94,
  hitSlop,
  disabled,
}) {
  const scale = useAnimatedValue(1);
  const pin = () =>
    Animated.spring(scale, {
      toValue: to,
      speed: 40,
      bounciness: 0,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  const pout = () =>
    Animated.spring(scale, {
      toValue: 1,
      speed: 18,
      bounciness: 12,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={pin}
      onPressOut={pout}
      style={wrapStyle}
      hitSlop={hitSlop}
      disabled={disabled}
    >
      <Animated.View style={[style, { transform: [{ scale: scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}
