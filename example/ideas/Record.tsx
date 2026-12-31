import { SpecularView } from 'expo-specular';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Choices } from '../Choices';

const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);
const record = { ios: require('../assets/record.usdz'), android: require('../assets/record.glb') };

const songs = {
  'Soft Boxes': { artist: 'The Highlights', seconds: 48 },
  'Quarter Turn': { artist: 'Yaw & Pitch', seconds: 36 },
} as const;
type Title = keyof typeof songs;
const actions = ['play', 'pause'] as const;

/** 33⅓ turns per minute. */
const degreesPerSecond = 200;
const lean = 48;

export function Record() {
  const [title, setTitle] = useState<Title>('Soft Boxes');
  const [action, setAction] = useState<(typeof actions)[number]>('play');
  const { artist, seconds } = songs[title];

  // The place in the song turns the record, so both always agree.
  const position = useSharedValue(0);
  const speed = useSharedValue(1);
  const isHeld = useSharedValue(false);
  const fingerAngle = useSharedValue(0);
  const size = useSharedValue({ width: 0, height: 0 });

  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (isHeld.value || speed.value === 0) return;
    const next = position.value + ((timeSincePreviousFrame ?? 0) / 1000) * speed.value;
    position.value = next % seconds;
  });

  const angleOf = (x: number, y: number) => {
    'worklet';
    // The record leans back, so it looks lower than it is.
    const down = (y - size.value.height / 2) / Math.cos((lean * Math.PI) / 180);
    return (Math.atan2(down, x - size.value.width / 2) * 180) / Math.PI;
  };
  const scrub = usePanGesture({
    minDistance: 0,
    onBegin: (event) => {
      isHeld.value = true;
      fingerAngle.value = angleOf(event.x, event.y);
    },
    onUpdate: (event) => {
      const angle = angleOf(event.x, event.y);
      // The short way around, also from 180 to -180.
      const turned = ((angle - fingerAngle.value + 540) % 360) - 180;
      fingerAngle.value = angle;
      const next = position.value + turned / degreesPerSecond;
      position.value = Math.min(Math.max(next, 0), seconds - 0.01);
    },
    onFinalize: () => {
      isHeld.value = false;
    },
  });

  const animatedProps = useAnimatedProps(() => ({
    modelTransform: [
      { rotateX: `${lean}deg` },
      { rotateZ: `${position.value * degreesPerSecond}deg` },
    ],
  }));
  const playedStyle = useAnimatedStyle(() => ({ width: `${(position.value / seconds) * 100}%` }));

  return (
    <View>
      <GestureDetector gesture={scrub}>
        <View
          collapsable={false}
          onLayout={({ nativeEvent }) => {
            size.value = nativeEvent.layout;
          }}
        >
          <AnimatedSpecularView
            style={{ height: 320 }}
            model={record}
            mode="manual"
            fill={0.98}
            labels={{
              Title: { text: title, letterSpacing: 0, textAlign: 'center' },
              Artist: { text: artist, color: '#fbe3b0', letterSpacing: 0, textAlign: 'center' },
            }}
            animatedProps={animatedProps}
          />
        </View>
      </GestureDetector>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.artist}>{artist}</Text>
      <View style={styles.track}>
        <Animated.View style={[styles.played, playedStyle]} />
      </View>
      <Choices
        options={actions}
        selected={action}
        onSelect={(next) => {
          setAction(next);
          // Like a real one, it needs a moment to start and stop.
          speed.value = withTiming(next === 'play' ? 1 : 0, { duration: 700 });
        }}
      />
      <Text style={styles.hint}>Turn the record with a finger to move through the song</Text>
      <Choices
        options={Object.keys(songs) as Title[]}
        selected={title}
        onSelect={(next) => {
          setTitle(next);
          position.value = 0;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: '#fff', fontSize: 26, fontWeight: '700', textAlign: 'center' },
  artist: { marginTop: 4, color: '#aab2c5', fontSize: 16, textAlign: 'center' },
  track: { height: 6, marginVertical: 24, borderRadius: 3, backgroundColor: '#1a1f2b' },
  played: { height: 6, borderRadius: 3, backgroundColor: '#f7b545' },
  hint: { marginVertical: 14, color: '#aab2c5', textAlign: 'center' },
});
