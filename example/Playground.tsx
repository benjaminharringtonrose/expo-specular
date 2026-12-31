import {
  type SpecularLabel,
  type SpecularMode,
  SpecularView,
  type SpecularViewProps,
} from 'expo-specular';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';

import { Choices } from './Choices';
import { useManualMotion } from './useManualMotion';

const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);

type Example = {
  model: SpecularViewProps['model'];
  /** What the text field changes, and where it goes on the model. */
  field?: { title: string; labels: (text: string) => Record<string, SpecularLabel> };
};
const exampleNames = ['card', 'monster', 'nucleus'] as const;
type ExampleName = (typeof exampleNames)[number];
const examples: Record<ExampleName, Example> = {
  card: {
    model: { ios: require('./assets/card.usdz'), android: require('./assets/card.glb') },
    field: {
      title: 'Name on the card',
      labels: (text) => ({
        CardholderName: { text },
        Expiry: { text: '12/29', textAlign: 'right' },
      }),
    },
  },
  monster: {
    model: { ios: require('./assets/monster.usdz'), android: require('./assets/monster.glb') },
    field: {
      title: 'Text on the sign',
      labels: (text) => ({
        Name: { text, color: '#2b1a0c', letterSpacing: 0, textAlign: 'center' },
      }),
    },
  },
  nucleus: {
    model: { ios: require('./assets/nucleus.usdz'), android: require('./assets/nucleus.glb') },
  },
};
const modes: SpecularMode[] = ['idle', 'spinning', 'flat', 'manual'];
const dragEnds = ['return', 'stay'] as const;

/** `onReady` is also called when the model can't be shown, so nobody waits for it forever. */
export function Playground({ onReady }: { onReady: () => void }) {
  const [mode, setMode] = useState<SpecularMode>('idle');
  const [afterDrag, setAfterDrag] = useState<(typeof dragEnds)[number]>('return');
  const [example, setExample] = useState<ExampleName>('card');
  const [texts, setTexts] = useState({ card: 'ADA LOVELACE', monster: 'Hello!', nucleus: '' });
  const [status, setStatus] = useState('Loading');
  const { model, field } = examples[example];
  const { gesture, animatedProps } = useManualMotion(mode === 'manual');

  return (
    <View>
      <Choices
        options={exampleNames}
        selected={example}
        onSelect={(next) => {
          if (next === example) return;
          setExample(next);
          setStatus('Loading');
        }}
      />
      <GestureDetector gesture={gesture}>
        <View collapsable={false}>
          <AnimatedSpecularView
            style={styles.model}
            animatedProps={animatedProps}
            model={model}
            labels={field?.labels(texts[example])}
            mode={mode}
            afterDrag={afterDrag}
            onLoad={() => {
              setStatus('Ready');
              onReady();
            }}
            onError={({ message }) => {
              setStatus(message);
              onReady();
            }}
            onTransitionEnd={({ mode }) => setStatus(`Finished: ${mode}`)}
          />
        </View>
      </GestureDetector>
      <Text style={styles.status}>{status}</Text>
      <Choices
        options={modes}
        selected={mode}
        onSelect={(next) => {
          if (next === mode) return;
          setMode(next);
          setStatus(`Changing to ${next}`);
        }}
      />
      {mode === 'manual' ? (
        <Text style={styles.label}>Throw it, pinch it, or double-tap to reset it</Text>
      ) : (
        <>
          <Text style={styles.label}>After a drag while idle</Text>
          <Choices options={dragEnds} selected={afterDrag} onSelect={setAfterDrag} />
        </>
      )}
      {field && (
        <TextInput
          accessibilityLabel={field.title}
          autoCorrect={false}
          maxLength={26}
          onChangeText={(text) => setTexts({ ...texts, [example]: text })}
          placeholder={field.title}
          placeholderTextColor="#7d8596"
          style={styles.input}
          value={texts[example]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  model: { height: 340 },
  status: { color: '#aab2c5', textAlign: 'center', marginBottom: 20 },
  label: { color: '#aab2c5', marginTop: 16, marginBottom: 8 },
  input: {
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#1a1f2b',
    color: '#fff',
    fontSize: 16,
  },
});
