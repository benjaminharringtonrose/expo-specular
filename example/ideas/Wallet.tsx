import { SpecularView } from 'expo-specular';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);

const cards = [
  {
    name: 'Everyday',
    model: { ios: require('../assets/card.usdz'), android: require('../assets/card.glb') },
    expiry: '12/29',
  },
  {
    name: 'Travel',
    model: {
      ios: require('../assets/card-travel.usdz'),
      android: require('../assets/card-travel.glb'),
    },
    expiry: '04/30',
  },
  {
    name: 'Credit',
    model: {
      ios: require('../assets/card-black.usdz'),
      android: require('../assets/card-black.glb'),
    },
    expiry: '08/31',
  },
];
type Card = (typeof cards)[number];

const viewHeight = 270;
/** Room above and below the card, for when it turns. */
const margin = 30;
const spring = { damping: 18, stiffness: 120, mass: 1 };

function WalletCard(props: { card: Card; top: number; isOpen: boolean; onOpen: () => void }) {
  const { card, top, isOpen, onOpen } = props;
  const y = useSharedValue(top);
  const turn = useSharedValue(0);

  useEffect(() => {
    y.value = withSpring(top, spring);
  }, [top, y]);
  useEffect(() => {
    turn.value = withSpring(isOpen ? 360 : 0, { damping: 20, stiffness: 60, mass: 1 });
  }, [isOpen, turn]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  // On top of the mode, so an open card can still be turned.
  const animatedProps = useAnimatedProps(() => ({
    modelTransform: [{ rotateY: `${turn.value}deg` }],
  }));

  return (
    <Animated.View pointerEvents="box-none" style={[styles.card, style]}>
      <View pointerEvents={isOpen ? 'auto' : 'none'}>
        <AnimatedSpecularView
          style={{ height: viewHeight }}
          model={card.model}
          // A flat card is as cheap as a picture: it isn't drawn again until something changes.
          mode={isOpen ? 'idle' : 'flat'}
          fill={0.9}
          labels={{
            CardholderName: { text: 'ADA LOVELACE' },
            Expiry: { text: card.expiry, textAlign: 'right' },
          }}
          animatedProps={animatedProps}
        />
      </View>
      {!isOpen && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open the ${card.name} card`}
          onPress={onOpen}
          style={styles.touchArea}
        />
      )}
    </Animated.View>
  );
}

export function Wallet() {
  const [open, setOpen] = useState<number | null>(null);
  const topOf = (index: number) => {
    if (open === null) return index * 64;
    if (index === open) return 0;
    // The others wait below, in the same order.
    return 290 + (index > open ? index - 1 : index) * 50;
  };
  return (
    <View style={styles.wallet}>
      {cards.map((card, index) => (
        <WalletCard
          key={card.name}
          card={card}
          top={topOf(index)}
          isOpen={index === open}
          onOpen={() => setOpen(index)}
        />
      ))}
      {open === null ? (
        <Text style={[styles.hint, styles.below]}>Tap a card to take it out</Text>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setOpen(null)} style={styles.close}>
          <Text style={styles.closeText}>Put it back</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wallet: { flex: 1, overflow: 'hidden' },
  card: { position: 'absolute', left: 0, right: 0 },
  touchArea: { position: 'absolute', left: 0, right: 0, top: margin, bottom: margin },
  hint: { color: '#aab2c5', textAlign: 'center' },
  below: { marginTop: 420 },
  close: { alignSelf: 'center', marginTop: 262, paddingVertical: 12, paddingHorizontal: 20 },
  closeText: { color: '#8fb0ff', fontSize: 16, fontWeight: '600' },
});
