# expo-specular

Native 3D models for Expo. [SceneKit](https://developer.apple.com/documentation/scenekit) draws
them on iOS and [Filament](https://github.com/google/filament) on Android.

![A bank card, a monster and an atomic nucleus turning side by side](https://raw.githubusercontent.com/benjaminharringtonrose/expo-specular/main/docs/public/images/hero.webp)

**[Read the docs](https://benjaminharringtonrose.github.io/expo-specular/)**

- **Smooth when JavaScript is busy.** Turning, throwing and spinning run natively.
- **Live text on the model.** A name on a card, or a number on a shirt.
- **Your own motion.** Gestures, scrolling, sensors and springs, with the `transform` syntax you
  know.

```tsx
import { SpecularView } from 'expo-specular';

<SpecularView
  style={{ height: 340 }}
  model={{ ios: require('./card.usdz'), android: require('./card.glb') }}
  labels={{ CardholderName: { text: 'ADA LOVELACE' } }}
  mode={isLoading ? 'spinning' : 'idle'}
/>;
```

## Install

> [!NOTE]
> The first release on npm is coming soon. Until then, you can
> [run the example app](https://github.com/benjaminharringtonrose/expo-specular/blob/main/CONTRIBUTING.md#running-the-example).

```sh
npx expo install expo-specular expo-asset
```

Let Metro bundle 3D models, in `metro.config.js`:

```js
const { getDefaultConfig } = require('expo/metro-config');
const { withSpecular } = require('expo-specular/metro');

module.exports = withSpecular(getDefaultConfig(__dirname));
```

Then make a [development build](https://docs.expo.dev/develop/development-builds/introduction/).
Expo Go doesn't include this library.

Needs Expo SDK 58 or later, iOS 16.4 or later, and Android 7 or later. There is no web renderer.

## Learn more

- [Getting started](https://benjaminharringtonrose.github.io/expo-specular/guide/getting-started),
  from an empty app to a card you can turn
- [Modes](https://benjaminharringtonrose.github.io/expo-specular/guide/modes): idle, spinning, flat
  and manual
- [Your own motion](https://benjaminharringtonrose.github.io/expo-specular/guide/motion) and
  [recipes](https://benjaminharringtonrose.github.io/expo-specular/guide/recipes)
- [Labels](https://benjaminharringtonrose.github.io/expo-specular/guide/labels)
- [Making a model](https://benjaminharringtonrose.github.io/expo-specular/guide/models) with Blender
- [Troubleshooting](https://benjaminharringtonrose.github.io/expo-specular/guide/troubleshooting)
- [Props](https://benjaminharringtonrose.github.io/expo-specular/reference)

[CONTRIBUTING.md](https://github.com/benjaminharringtonrose/expo-specular/blob/main/CONTRIBUTING.md)
explains how to run the example app and change the library.

## License

MIT
