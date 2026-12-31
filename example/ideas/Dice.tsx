import { SpecularView } from 'expo-specular';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);
const dice = { ios: require('../assets/dice.usdz'), android: require('../assets/dice.glb') };

/** How far to turn the die around x and y so that a side faces the front. */
const turns = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] } as const;
type Side = keyof typeof turns;
const randomSide = () => (1 + Math.floor(Math.random() * 6)) as Side;

type Roll = { sides: [Side, Side]; count: number };

function Die(props: { side: Side; roll: number; duration: number; onRest: () => void }) {
  const { side, roll, duration, onRest } = props;
  const turnX = useSharedValue<number>(turns[side][0]);
  const turnY = useSharedValue<number>(turns[side][1]);
  const height = useSharedValue(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new roll moves the die
  useEffect(() => {
    if (roll === 0) return;
    const timing = { duration, easing: Easing.out(Easing.cubic) };
    // At least one and a half turns, and it ends on the side that was drawn.
    const next = (from: number, to: number) => to + 360 * (Math.round(from / 360) + 2);
    turnX.value = withTiming(next(turnX.value, turns[side][0]), timing);
    turnY.value = withTiming(next(turnY.value, turns[side][1]), timing, (finished) => {
      if (finished) scheduleOnRN(onRest);
    });
    const jump = (points: number, share: number) => [
      withTiming(points, { duration: duration * share, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: duration * share, easing: Easing.in(Easing.quad) }),
    ];
    height.value = withSequence(...jump(62, 0.21), ...jump(20, 0.12), ...jump(5, 0.06));
  }, [roll]);

  const animatedProps = useAnimatedProps(() => ({
    modelTransform: [
      { translateY: 14 - height.value },
      // Seen a little from above and from the side.
      { rotateX: '-24deg' },
      { rotateY: '22deg' },
      { rotateX: `${turnX.value}deg` },
      { rotateY: `${turnY.value}deg` },
    ],
  }));

  return (
    <AnimatedSpecularView
      style={{ flex: 1, height: 260 }}
      model={dice}
      mode="manual"
      fill={0.48}
      animatedProps={animatedProps}
    />
  );
}

export function Dice() {
  const [roll, setRoll] = useState<Roll>({ sides: [5, 3], count: 0 });
  const [isRolling, setIsRolling] = useState(false);
  const [first, second] = roll.sides;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Roll the dice"
      disabled={isRolling}
      onPress={() => {
        setRoll({ sides: [randomSide(), randomSide()], count: roll.count + 1 });
        setIsRolling(true);
      }}
    >
      <View style={styles.table}>
        <Die side={first} roll={roll.count} duration={1300} onRest={() => {}} />
        <Die side={second} roll={roll.count} duration={1500} onRest={() => setIsRolling(false)} />
      </View>
      <Text accessibilityLiveRegion="polite" style={styles.total}>
        {isRolling ? ' ' : first + second}
      </Text>
      <Text style={styles.hint}>Tap the table to roll</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  table: {
    flexDirection: 'row',
    marginTop: 16,
    borderRadius: 28,
    borderWidth: 6,
    borderColor: '#0a3d30',
    backgroundColor: '#12604b',
  },
  total: { marginTop: 20, color: '#fff', fontSize: 56, fontWeight: '700', textAlign: 'center' },
  hint: { color: '#aab2c5', textAlign: 'center' },
});
