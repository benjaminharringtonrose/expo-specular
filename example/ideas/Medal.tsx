import { SpecularView } from 'expo-specular';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Choices } from '../Choices';

const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);
const medal = { ios: require('../assets/medal.usdz'), android: require('../assets/medal.glb') };

const streaks = ['7', '30', '100', '365'] as const;
const gold = '#ffdf9e';

/** One model for every achievement. The number and the engraving are labels. */
export function Medal() {
  const [days, setDays] = useState<(typeof streaks)[number]>('7');
  const turn = useSharedValue(-900);
  const scale = useSharedValue(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: every new medal makes an entrance
  useEffect(() => {
    turn.value = -900;
    scale.value = 0;
    turn.value = withTiming(0, { duration: 1800, easing: Easing.out(Easing.cubic) });
    scale.value = withSpring(1, { damping: 14, stiffness: 70, mass: 1 });
  }, [days]);

  // On top of `idle`, so people can still turn it.
  const animatedProps = useAnimatedProps(() => ({
    modelTransform: [{ scale: Math.max(scale.value, 0.01) }, { rotateY: `${turn.value}deg` }],
  }));

  return (
    <View>
      <AnimatedSpecularView
        style={{ height: 360 }}
        model={medal}
        fill={0.78}
        labels={{
          Number: { text: days, color: gold, letterSpacing: 0, textAlign: 'center' },
          Unit: { text: 'DAY STREAK', color: gold, textAlign: 'center' },
          Engraving: { text: 'ADA LOVELACE', color: gold, textAlign: 'center' },
          Date: { text: '10 DECEMBER', color: gold, textAlign: 'center' },
        }}
        animatedProps={animatedProps}
      />
      <Text style={styles.title}>{days} days in a row</Text>
      <Text style={styles.hint}>Turn it over to see the engraving</Text>
      <Choices options={streaks} selected={days} onSelect={setDays} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: '#fff', fontSize: 26, fontWeight: '700', textAlign: 'center' },
  hint: { marginTop: 6, marginBottom: 24, color: '#aab2c5', textAlign: 'center' },
});
