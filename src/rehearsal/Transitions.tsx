import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';

export function PageTransition({
  children, route, reducedMotion, direction = 'forward', compact = false,
}: {
  children: ReactNode;
  route: string;
  compact?: boolean;
  reducedMotion: boolean;
  direction?: 'forward' | 'back';
}) {
  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  const turn=route.startsWith('turn-');
  const production=route.startsWith('production-');
  const vertical=turn||route==='player'||route==='report';
  useLayoutEffect(() => {
    if (reducedMotion) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1, duration: production?585:turn?260:direction==='back'?280:360, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reducedMotion, route, direction]);

  const shift=progress.interpolate({inputRange:[0,1],outputRange:[vertical?18:direction==='forward'?14:-14,0]});
  return <Animated.View style={{
    ...(compact ? {flexShrink:1} : {flex:1}),
    opacity:progress.interpolate({inputRange:[0,1],outputRange:[turn?.42:compact?.68:.94,1]}),
    transform:production?[{scale:progress.interpolate({inputRange:[0,1],outputRange:[.94,1]})}]
      :vertical?[{translateY:shift}]:[{translateX:shift}],
  }}>{children}</Animated.View>;
}
