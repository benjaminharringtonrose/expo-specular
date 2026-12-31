# expo-specular

Native 3D models for Expo. [SceneKit](https://developer.apple.com/documentation/scenekit) draws
them on iOS and [Filament](https://github.com/google/filament) on Android. JavaScript says which
model, which texts and which mode. Turning, spinning and flattening run natively, so they stay smooth
when JavaScript is busy.

It was made for bank cards, and works with any model.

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
| `idle` | Faces the camera and sways a little. People can turn it, and `afterDrag` says what happens then. |
| `spinning` | Turns without stopping. People can throw it either way. |
| `flat` | Faces the camera and loses its perspective until it looks like a picture. It can't be turned. |
| `manual` | Goes to the front and holds still, so only [your own motion](#your-own-motion) moves it. |

Change `mode` whenever you like, also halfway through a transition. `onTransitionEnd` tells you when the
model has arrived.

`flat` is for handing over to an ordinary view. When it ends, the front of the model is exactly
centered and fills the `fill` fraction of the view, so an image of the same size lines up with it.

## Your own motion

`modelTransform` moves the model itself, with the syntax and the directions of React Native's
[`transform`](https://reactnative.dev/docs/transforms) style. Nothing is smoothed or limited: the model
is where you say, in the next frame.

```tsx
<SpecularView
  mode="manual"
  modelTransform={[{ translateY: -20 }, { rotateX: '15deg' }, { rotateY: '200deg' }, { scale: 1.2 }]}
/>;
```

It takes `rotate`, `rotateX`, `rotateY`, `rotateZ`, `scale`, `scaleX`, `scaleY`, `scaleZ`,
`translateX`, `translateY`, `translateZ`, and a `matrix` of 16 numbers for anything else, such as a
quaternion. Distances are in points, and everything happens around the middle of the model. The
model is cut off at the edges of its view, so make the view bigger or `fill` smaller if it moves far.

- With `mode="manual"`, nothing else moves the model.
- In every other mode it comes on top of what the mode does. You can lean a spinning model, for
  example.

To animate it, let [Reanimated](https://docs.swmansion.com/react-native-reanimated/) set it on the UI
thread. Gestures, scrolling and sensors all work this way:

```tsx
const AnimatedSpecularView = Animated.createAnimatedComponent(SpecularView);

const turn = useSharedValue(0);
const pan = usePanGesture({
  onUpdate: (event) => {
    turn.value += event.changeX / 2;
  },
  onDeactivate: (event) => {
    turn.value = withDecay({ velocity: event.velocityX / 2 });
  },
});
const animatedProps = useAnimatedProps(() => ({
  modelTransform: [{ rotateY: `${turn.value}deg` }],
}));

<GestureDetector gesture={pan}>
  <View collapsable={false}>
    <AnimatedSpecularView mode="manual" animatedProps={animatedProps} model={card} />
  </View>
</GestureDetector>;
```

`fill` and `spinSpeed` can be animated in the same way. [`example/useManualMotion.ts`](example/useManualMotion.ts)
adds pinching and a double-tap. The library itself doesn't need Reanimated.

## Labels

Labels put live text on the model, such as a name on a card or a number on a shirt. Each one goes on
a flat part of the model, by the name that part has in the file:

```tsx
<SpecularView
  model={card}
  labels={{
    CardholderName: { text: name },
    Expiry: { text: '12/29', color: '#cccccc', textAlign: 'right' },
  }}
/>;
```

| Field | Type | Default | |
| --- | --- | --- | --- |
| `text` | `string` | | Long texts shrink to fit. An empty text hides the part. |
| `color` | `ColorValue` | white | |
| `fontFamily` | `string` | system font | A font the app has loaded, for example with `expo-font`. |
| `letterSpacing` | `number` | `0.08` | A fraction of the font size. |
| `textAlign` | `'left' \| 'center' \| 'right'` | `'left'` | |

Parts without a label look the way they do in the file. Screen readers read all the texts, unless you
set `accessibilityLabel`.

## Props

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `model` | `{ ios, android }` | | A `.usdz` file for iOS and a `.glb` file for Android. Each is a `require`, a `file://` or an `https://` address. |
| `labels` | `{ [part]: label }` | | Texts to draw onto the model. See [Labels](#labels). |
| `mode` | `'idle' \| 'spinning' \| 'flat' \| 'manual'` | `'idle'` | The first one is where the model starts. Later ones are transitions. |
| `modelTransform` | `ModelTransform` | | Moves the model itself. See [Your own motion](#your-own-motion). |
| `spinSpeed` | `number` | `90` | Degrees per second. Negative turns the other way. |
| `fill` | `number` | `0.8` | How much of the view the front of the model fills, from 0 to 1. |
| `gestureEnabled` | `boolean` | `true` | |
| `afterDrag` | `'return' \| 'stay'` | `'return'` | While `idle`, a model that is let go turns to its front or back, or stays where it was left. With `stay` it can also be turned all the way around in every direction. |
| `onLoad` | `() => void` | | The model is ready. |
| `onError` | `({ message }) => void` | | |
| `onTransitionEnd` | `({ mode }) => void` | | A transition has finished. |

It also takes every `View` prop. The view is transparent, so put anything behind it.

Good to know:

- Inside a vertical scroll view, drags have to start sideways, so the page can still scroll.
  Anywhere else they can start in any direction.
- A turning model needs room. If its edges are cut off, make the view taller or `fill` smaller.
- With Reduce Motion on, or animations off on Android, the model doesn't sway or spin. Changes of
  mode still run, and `onTransitionEnd` is still called. `modelTransform` always applies, so check
  Reduce Motion yourself when you animate it.

## Models

Why two files? SceneKit can't open glTF and Filament can't open USDZ. Export both from the same
scene, for example with Blender. [docs/models.md](docs/models.md) explains how to build one, and how
to add parts for labels.

## Example

[`example`](example) is an app with a debit card, a monster that holds up your text, and an atomic
nucleus without labels. [`scripts/models`](scripts/models) builds all three in both formats.

## License

MIT
