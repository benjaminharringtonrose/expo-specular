import type { SpecularViewProps } from 'expo-specular';
import { useEffect } from 'react';
import {
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { useAnimatedProps, useSharedValue, withDecay, withSpring } from 'react-native-reanimated';

/** Throw, pinch and double-tap. It's all app code, and runs on the UI thread. */
export function useManualMotion(enabled: boolean) {
  const turnX = useSharedValue(0);
  const turnY = useSharedValue(0);
  const scale = useSharedValue(1);

  const reset = () => {
    'worklet';
    // To the closest full turn, so it never unwinds.
    turnX.value = withSpring(Math.round(turnX.value / 360) * 360);
    turnY.value = withSpring(Math.round(turnY.value / 360) * 360);
    scale.value = withSpring(1);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when it's turned off
  useEffect(() => {
    if (!enabled) reset();
  }, [enabled]);

  const pan = usePanGesture({
    enabled,
    onUpdate: (event) => {
      turnX.value -= event.changeY / 2;
      turnY.value += event.changeX / 2;
    },
    onDeactivate: (event) => {
      turnX.value = withDecay({ velocity: -event.velocityY / 2 });
      turnY.value = withDecay({ velocity: event.velocityX / 2 });
    },
  });
  const pinch = usePinchGesture({
    enabled,
    onUpdate: (event) => {
      scale.value = Math.min(Math.max(scale.value * event.scaleChange, 0.5), 2);
    },
  });
  const doubleTap = useTapGesture({ enabled, numberOfTaps: 2, onActivate: reset });

  const animatedProps = useAnimatedProps<Pick<SpecularViewProps, 'modelTransform'>>(() => ({
    modelTransform: [
      { scale: scale.value },
      { rotateX: `${turnX.value}deg` },
      { rotateY: `${turnY.value}deg` },
    ],
  }));
  return { gesture: useSimultaneousGestures(pan, pinch, doubleTap), animatedProps };
}
