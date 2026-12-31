import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';

export function PageTransition({
  children, route, reducedMotion, direction = 'forward',
}: {
  children: ReactNode;
  route: string;
  reducedMotion: boolean;
  direction?: 'forward' | 'back';
}) {
  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useLayoutEffect(() => {
    if (reducedMotion) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reducedMotion, route]);

  const offset = direction === 'forward' ? 18 : -18;
  return <Animated.View style={{
    flex: 1,
    opacity: progress,
    transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) }],
  }}>{children}</Animated.View>;
}
