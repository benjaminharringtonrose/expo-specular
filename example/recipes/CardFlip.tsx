import { SpecularView } from 'expo-specular';
import { useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';

import { card } from './models';

const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);

export function CardFlip() {
  const [isFlipped, setIsFlipped] = useState(false);
  const turn = useSharedValue(0);

  const animatedProps = useAnimatedProps(() => {
    // Smaller halfway, so the edges stay inside the view.
    const halfway = Math.abs(Math.sin((turn.value * Math.PI) / 180));
    return {
      modelTransform: [{ scale: 1 - halfway * 0.15 }, { rotateY: `${turn.value}deg` }],
    };
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isFlipped ? 'Show the front' : 'Show the back'}
      onPress={() => {
        setIsFlipped(!isFlipped);
        turn.value = withSpring(isFlipped ? 0 : 180, { damping: 14, stiffness: 90, mass: 1 });
      }}
    >
      <AnimatedSpecularView
        style={{ height: 340 }}
        model={card}
        mode="manual"
        animatedProps={animatedProps}
      />
    </Pressable>
  );
}
