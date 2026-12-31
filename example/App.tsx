import {
  type SpecularLabel,
  type SpecularMode,
  SpecularView,
  type SpecularViewProps,
} from 'expo-specular';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';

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

function Choices<T extends string>(props: {
  options: readonly T[];
  selected: T;
  onSelect: (option: T) => void;
}) {
  return (
    <View style={styles.choices}>
      {props.options.map((option) => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: option === props.selected }}
          onPress={() => props.onSelect(option)}
          style={[styles.choice, option === props.selected && styles.selected]}
        >
          <Text style={styles.choiceText}>{option}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function App() {
  const [mode, setMode] = useState<SpecularMode>('idle');
  const [afterDrag, setAfterDrag] = useState<(typeof dragEnds)[number]>('return');
  const [example, setExample] = useState<ExampleName>('card');
  const [texts, setTexts] = useState({ card: 'ADA LOVELACE', monster: 'Hello!', nucleus: '' });
  const [status, setStatus] = useState('Loading');
  const { model, field } = examples[example];
  const { gesture, animatedProps } = useManualMotion(mode === 'manual');

  return (
    <GestureHandlerRootView style={styles.screen}>
      <StatusBar style="light" />
      <Text style={styles.title}>expo-specular</Text>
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
            onLoad={() => setStatus('Ready')}
            onError={({ message }) => setStatus(message)}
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
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0d12', padding: 20, paddingTop: 80 },
  title: { color: '#fff', fontSize: 28, fontWeight: '700', marginBottom: 16 },
  model: { height: 340 },
  status: { color: '#aab2c5', textAlign: 'center', marginBottom: 20 },
  choices: { flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#1a1f2b',
  },
  selected: { backgroundColor: '#2c5be0' },
  choiceText: { color: '#fff', fontSize: 16, fontWeight: '600' },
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
