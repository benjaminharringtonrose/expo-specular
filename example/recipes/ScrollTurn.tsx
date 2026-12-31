import { SpecularView } from 'expo-specular';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedRef,
  useScrollOffset,
} from 'react-native-reanimated';

import { monster } from './models';

const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);

export function ScrollTurn() {
  const scrollView = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollView);

  const animatedProps = useAnimatedProps(() => ({
    // A full turn for every 720 points.
    modelTransform: [{ rotateY: `${offset.value / 2}deg` }],
  }));

  return (
    <View style={{ flex: 1 }}>
      <AnimatedSpecularView
        style={{ height: 340 }}
        model={monster}
        mode="manual"
        animatedProps={animatedProps}
      />
      <Animated.ScrollView ref={scrollView}>
        {Array.from({ length: 20 }, (_, index) => `Row ${index + 1}`).map((row) => (
          <Text key={row} style={styles.row}>
            {row}
          </Text>
        ))}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { color: '#aab2c5', fontSize: 16, paddingVertical: 22 },
});
