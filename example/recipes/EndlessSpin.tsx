import { SpecularView } from 'expo-specular';
import { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { monster } from './models';

const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);

export function EndlessSpin() {
  const spin = useSharedValue(0);
  const tilt = useSharedValue(-15);

  useEffect(() => {
    // A full turn every 6 seconds.
    spin.value = withRepeat(withTiming(360, { duration: 6000, easing: Easing.linear }), -1);
    // From -15 to 15 degrees and back.
    tilt.value = withRepeat(withTiming(15, { duration: 2000 }), -1, true);
  }, [spin, tilt]);

  const animatedProps = useAnimatedProps(() => ({
    modelTransform: [{ rotateX: `${tilt.value}deg` }, { rotateY: `${spin.value}deg` }],
  }));

  return (
    <AnimatedSpecularView
      style={{ height: 340 }}
      model={monster}
      mode="manual"
      animatedProps={animatedProps}
    />
  );
}
