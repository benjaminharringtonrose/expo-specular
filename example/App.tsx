import { type SpecularPhase, SpecularView } from 'expo-specular';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

const card = {
  ios: require('./assets/card.usdz'),
  android: require('./assets/card.glb'),
};
const phases: SpecularPhase[] = ['idle', 'spinning', 'flat'];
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
  const [phase, setPhase] = useState<SpecularPhase>('idle');
  const [afterDrag, setAfterDrag] = useState<(typeof dragEnds)[number]>('return');
  const [name, setName] = useState('ADA LOVELACE');
  const [status, setStatus] = useState('Loading');

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Text style={styles.title}>expo-specular</Text>
      <SpecularView
        style={styles.card}
        model={card}
        name={name}
        phase={phase}
        afterDrag={afterDrag}
        onLoad={() => setStatus('Ready')}
        onError={({ message }) => setStatus(message)}
        onPhaseEnd={({ phase }) => setStatus(`Finished: ${phase}`)}
      />
      <Text style={styles.status}>{status}</Text>
      <Choices
        options={phases}
        selected={phase}
        onSelect={(next) => {
          if (next === phase) return;
          setPhase(next);
          setStatus(`Changing to ${next}`);
        }}
      />
      <Text style={styles.label}>After a drag while idle</Text>
      <Choices options={dragEnds} selected={afterDrag} onSelect={setAfterDrag} />
      <TextInput
        accessibilityLabel="Name on the card"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={26}
        onChangeText={setName}
        placeholder="Name on the card"
        placeholderTextColor="#7d8596"
        style={styles.input}
        value={name}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0d12', padding: 20, paddingTop: 80 },
  title: { color: '#fff', fontSize: 28, fontWeight: '700' },
  card: { height: 340 },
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
