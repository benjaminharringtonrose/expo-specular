# expo-specular

Native 3D models for Expo. [SceneKit](https://developer.apple.com/documentation/scenekit) draws
them on iOS and [Filament](https://github.com/google/filament) on Android. JavaScript says which
model, which name and which mode. Turning, spinning and flattening run natively, so they stay smooth
when JavaScript is busy.

It was made for bank cards, and works with any model.

```tsx
import { SpecularView } from 'expo-specular';

<SpecularView
  style={{ height: 340 }}
  model={{ ios: require('./card.usdz'), android: require('./card.glb') }}
  name="ADA LOVELACE"
  mode={isLoading ? 'spinning' : 'idle'}
/>;
```

## Install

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

Needs Expo SDK 58 or later, iOS 16.4 or later, and Android 7 or later. There is no web renderer: the
view stays empty there and calls `onError`.

## Modes

| Mode | What the model does |
| --- | --- |
| `idle` | Faces the camera and sways a little. People can turn it, and it settles on its front or its back. |
| `spinning` | Turns without stopping. People can throw it either way. |
| `flat` | Faces the camera and loses its perspective until it looks like a picture. It can't be turned. |

Change `mode` whenever you like, also halfway through a transition. `onTransitionEnd` tells you when the
model has arrived.

`flat` is for handing over to an ordinary view. When it ends, the front of the model is exactly
centered and fills the `fill` fraction of the view, so an image of the same size lines up with it.

## Props

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `model` | `{ ios, android }` | | A `.usdz` file for iOS and a `.glb` file for Android. Each is a `require`, a `file://` or an `https://` address. |
| `name` | `string` | | Drawn onto the part of the model called `nameSurface`. Without a name, that part is hidden. |
| `nameStyle` | `{ color, fontFamily, letterSpacing, textAlign }` | white, system font | `letterSpacing` is a fraction of the font size. |
| `nameSurface` | `string` | `'NameSurface'` | |
| `mode` | `'idle' \| 'spinning' \| 'flat'` | `'idle'` | The first one is where the model starts. Later ones are transitions. |
| `spinSpeed` | `number` | `90` | Degrees per second. Negative turns the other way. |
| `fill` | `number` | `0.8` | How much of the view the front of the model fills, from 0 to 1. |
| `gestureEnabled` | `boolean` | `true` | |
| `afterDrag` | `'return' \| 'stay'` | `'return'` | While `idle`, a model that is let go turns to its front or back, or stays where it was left. |
| `onLoad` | `() => void` | | The model is ready. |
| `onError` | `({ message }) => void` | | |
| `onTransitionEnd` | `({ mode }) => void` | | A transition has finished. |

It also takes every `View` prop. The view is transparent, so put anything behind it.

Good to know:

- Inside a vertical scroll view, drags have to start sideways, so the page can still scroll.
  Anywhere else they can start in any direction.
- A turning model needs room. If its edges are cut off, make the view taller or `fill` smaller.
- With Reduce Motion on, or animations off on Android, the model doesn't sway or spin. Changes of
  mode still run, and `onTransitionEnd` is still called.

## Models

Why two files? SceneKit can't open glTF and Filament can't open USDZ. Export both from the same
scene, for example with Blender. [docs/models.md](docs/models.md) explains how to build one, and how
to add a surface for the name.

## Example

[`example`](example) is an app with a debit card. [`scripts/make-card.mjs`](scripts/make-card.mjs)
builds the card in both formats.

## License

MIT
