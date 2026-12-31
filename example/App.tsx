import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Choices } from './Choices';
import { Playground } from './Playground';
import { Recipes } from './Recipes';

const pages = ['playground', 'recipes'] as const;

export default function App() {
  const [page, setPage] = useState<(typeof pages)[number]>('playground');
  return (
    <GestureHandlerRootView style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.pages}>
        <Choices options={pages} selected={page} onSelect={setPage} />
      </View>
      {page === 'playground' ? <Playground /> : <Recipes />}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0d12', padding: 20, paddingTop: 70 },
  pages: { marginBottom: 24 },
});
