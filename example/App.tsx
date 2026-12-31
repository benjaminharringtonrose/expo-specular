import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Choices } from './Choices';
import { Ideas } from './Ideas';
import { Playground } from './Playground';
import { Recipes } from './Recipes';

// Stays until the first model is ready, so the app opens in one go.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 250 });

const pages = ['playground', 'ideas', 'recipes'] as const;

export default function App() {
  const [page, setPage] = useState<(typeof pages)[number]>('playground');
  return (
    <GestureHandlerRootView style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.pages}>
        <Choices options={pages} selected={page} onSelect={setPage} />
      </View>
      {page === 'playground' && <Playground onReady={SplashScreen.hide} />}
      {page === 'ideas' && <Ideas />}
      {page === 'recipes' && <Recipes />}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0d12', padding: 20, paddingTop: 70 },
  pages: { marginBottom: 24 },
});
