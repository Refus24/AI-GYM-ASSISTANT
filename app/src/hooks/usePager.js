// The horizontal swipe between the four pages: which page is shown and how far it is scrolled.
import { useCallback, useMemo, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { USE_NATIVE_DRIVER, useAnimatedValue } from '../components/animation';
import { PAGES } from '../constants';

export function usePager(width) {
  const scrollX = useAnimatedValue(0);
  const ref = useRef(null);
  const pageRef = useRef(0);
  const [page, setPage] = useState(0);

  const show = useCallback((i) => {
    pageRef.current = i;
    setPage(i);
  }, []);

  const goTo = useCallback(
    (i) => {
      show(i);
      if (ref.current) ref.current.scrollTo({ x: i * width, animated: true });
    },
    [width, show],
  );

  // Created once per page width. The listener reads pageRef only while the user swipes, not
  // during render; the lint rule cannot see that through Animated.event.
  const onScroll = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs
      Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: USE_NATIVE_DRIVER,
        listener: (e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / width);
          if (i !== pageRef.current && i >= 0 && i < PAGES.length) show(i);
        },
      }),
    [scrollX, width, show],
  );

  // Back to the first page. The scroll value is reset too: the pages are fresh after a new
  // sign-in and start at the left, so an old value would leave them faded out.
  const reset = useCallback(() => {
    show(0);
    scrollX.setValue(0);
  }, [show, scrollX]);

  return { ref, scrollX, page, goTo, reset, onScroll };
}
