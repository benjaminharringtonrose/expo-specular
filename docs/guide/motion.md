# Your own motion

`modelTransform` moves the model itself, with the syntax and the directions of React Native's
[`transform`](https://reactnative.dev/docs/transforms) style:

```tsx
<SpecularView
  model={card}
  mode="manual"
  modelTransform={[{ translateY: -20 }, { rotateX: '15deg' }, { rotateY: '200deg' }, { scale: 1.2 }]}
/>
```

Nothing is smoothed or limited. The model is where you say, in the next frame.

## Steps

| Step | Value |
| --- | --- |
| `rotateX`, `rotateY`, `rotateZ`, `rotate` | An angle, such as `'45deg'` or `'1.5rad'`. `rotate` is the same as `rotateZ`. |
| `scale`, `scaleX`, `scaleY`, `scaleZ` | A number |
| `translateX`, `translateY`, `translateZ` | Points |
| `matrix` | 16 numbers, columns first, without perspective. For anything else, such as a quaternion. |

The order matters, as in React Native. Everything happens around the middle of the model.

The model is cut off at the edges of its view. If it moves far, make the view bigger or `fill` smaller.

## With or without a mode

With `mode="manual"`, nothing else moves the model. In every other mode your transform comes on top of
what the mode does. This leans a model that spins by itself:

<<< ../../example/recipes/LeaningSpin.tsx

<Clip name="leaning-spin" label="A card that leans to the side while it spins" />

## Animate it

Let [Reanimated](https://docs.swmansion.com/react-native-reanimated/) set `modelTransform`. It does so on
the UI thread, so nothing renders again and the model keeps moving while JavaScript is busy. The
library itself doesn't need Reanimated.

1. Make an animated version of the view.
2. Keep your numbers in shared values.
3. Turn them into a transform in `useAnimatedProps`.

<<< ../../example/recipes/EndlessSpin.tsx

<Clip name="endless-spin" label="A monster that spins and rocks at the same time" />

`fill` and `spinSpeed` can be animated in the same way.

## Gestures

This hook lets people throw the model, pinch it, and double-tap to reset it. It uses
[Gesture Handler](https://docs.swmansion.com/react-native-gesture-handler/):

<<< ../../example/useManualMotion.ts

Put its gesture around the view. The extra `View` gives the gesture something to hold on to:

```tsx
const { gesture, animatedProps } = useManualMotion(true);

<GestureDetector gesture={gesture}>
  <View collapsable={false}>
    <AnimatedSpecularView
      style={{ height: 340 }}
      model={card}
      mode="manual"
      animatedProps={animatedProps}
    />
  </View>
</GestureDetector>;
```

Gesture Handler also needs one `GestureHandlerRootView` around your app.

## Reduce Motion

`modelTransform` always applies, also with Reduce Motion on. Reanimated's own animations follow that
setting by default. If you move the model in another way, check it with `useReducedMotion`.
