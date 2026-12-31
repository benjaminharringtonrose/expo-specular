import { SpecularView } from 'expo-specular';
import Animated, { SensorType, useAnimatedProps, useAnimatedSensor } from 'react-native-reanimated';

import { card } from './models';

const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);

const mostDegrees = 35;
/** People hold a phone about halfway between upright and flat. */
const restDegrees = 45;

function toDegrees(radians: number) {
  'worklet';
  const degrees = (radians * 180) / Math.PI;
  return Math.min(Math.max(degrees, -mostDegrees), mostDegrees);
}

export function TiltWithPhone() {
  const { sensor } = useAnimatedSensor(SensorType.GRAVITY);

  const animatedProps = useAnimatedProps(() => {
    const { x, y, z } = sensor.value;
    // Simulators have no sensor.
    if (x === 0 && y === 0 && z === 0) return { modelTransform: [] };
    const sideways = Math.atan2(x, Math.hypot(y, z));
    const back = Math.atan2(-z, -y) - (restDegrees * Math.PI) / 180;
    // Turning against the phone makes the model seem to stay where it is.
    return {
      modelTransform: [
        { rotateX: `${-toDegrees(back)}deg` },
        { rotateY: `${-toDegrees(sideways)}deg` },
      ],
    };
  });

  return (
    <AnimatedSpecularView
      style={{ height: 340 }}
      model={card}
      mode="manual"
      animatedProps={animatedProps}
    />
  );
}
