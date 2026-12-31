import { Pressable, StyleSheet, Text, View } from 'react-native';

export function Choices<T extends string>(props: {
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

const styles = StyleSheet.create({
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
});
