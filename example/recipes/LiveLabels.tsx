import { SpecularView } from 'expo-specular';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { card } from './models';

export function LiveLabels() {
  const [name, setName] = useState('ADA LOVELACE');
  return (
    <View>
      <SpecularView
        style={{ height: 340 }}
        model={card}
        labels={{
          CardholderName: { text: name },
          Expiry: { text: '12/29', textAlign: 'right' },
        }}
      />
      <TextInput
        accessibilityLabel="Name on the card"
        autoCapitalize="characters"
        autoCorrect={false}
        onChangeText={setName}
        style={styles.input}
        value={name}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { padding: 16, borderRadius: 12, backgroundColor: '#1a1f2b', color: '#fff', fontSize: 16 },
});
