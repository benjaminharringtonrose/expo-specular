# Getting started

This takes an empty Expo app to a card you can turn with your finger.

::: warning Not on npm yet
The first release is coming soon. Until then `expo-specular` can't be installed from npm. To try it
today, run the [example app](https://github.com/benjaminharringtonrose/expo-specular/blob/main/CONTRIBUTING.md#running-the-example).
:::

You need Expo SDK 58 or later. The library runs on iOS 16.4 or later and Android 7 or later. It has no
web renderer: there the view stays empty and calls `onError`.

## 1. Install

In a new app, or in the one you have:

```sh
npx create-expo-app@latest my-app --template blank-typescript
cd my-app
npx expo install expo-specular expo-asset
```

## 2. Let Metro bundle 3D models

Without this, Metro says `Unable to resolve "./assets/card.usdz"`. If you don't have a
`metro.config.js`, run `npx expo customize metro.config.js` first. Then wrap the config:

```js
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config');
const { withSpecular } = require('expo-specular/metro');

module.exports = withSpecular(getDefaultConfig(__dirname));
```

## 3. Add a model

SceneKit can't open glTF and Filament can't open USDZ, so every model is two files. Download the example
card and put both files in `assets`:

- [card.usdz](https://github.com/benjaminharringtonrose/expo-specular/raw/main/example/assets/card.usdz)
  for iOS
- [card.glb](https://github.com/benjaminharringtonrose/expo-specular/raw/main/example/assets/card.glb)
  for Android

Give the two files of a model the same name. Then each platform only bundles the one it needs.

[Making a model](./models) explains how to make your own.

## 4. Show it

```tsx
// App.tsx
import { SpecularView } from 'expo-specular';
import { StyleSheet, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.screen}>
      <SpecularView
        style={styles.model}
        model={{ ios: require('./assets/card.usdz'), android: require('./assets/card.glb') }}
        labels={{ CardholderName: { text: 'ADA LOVELACE' } }}
        onError={({ message }) => console.warn(message)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', backgroundColor: '#0b0d12' },
  model: { height: 340 },
});
```

Two things are easy to miss:

- The view needs a height. Like any `View`, it is 0 points tall without one.
- `onError` is the only place that tells you what is wrong with a model, so always set it while
  you're building.

## 5. Run it

```sh
npx expo run:ios
npx expo run:android
```

The library has native code, so Expo Go can't show it. These commands make a
[development build](https://docs.expo.dev/develop/development-builds/introduction/) instead. You
only need a new one after installing or updating a native library.

## Next

- [Modes](./modes): make it spin, or lie flat like a picture
- [Your own motion](./motion): move it yourself
- [Labels](./labels): change the text on it
