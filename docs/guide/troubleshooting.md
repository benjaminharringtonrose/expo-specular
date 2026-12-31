# Troubleshooting

Set `onError` first. It says what is wrong with a model or a label:

```tsx
<SpecularView
  model={card}
  onError={({ message }) => console.warn(message)}
/>
```

## The app doesn't build or start

### `Unable to resolve "./assets/card.usdz"`

Metro doesn't know about 3D models yet. Add `withSpecular` to `metro.config.js`, as in
[Getting started](./getting-started#_2-let-metro-bundle-3d-models), and restart Metro.

### `Duplicate resources` in an Android release build

A `.glb` and a `.usdz` with the same name are both in the app. `withSpecular` in `metro.config.js`
leaves the `.usdz` out. If you already use it, delete `android/app/build` once, because it can still
hold the old files.

### The native view or module `Specular` can't be found

You're in Expo Go, or the app was built before you installed the library. Run `npx expo run:ios` or
`npx expo run:android`.

## Nothing shows

- **Does the view have a height?** It's 0 points tall without one.
- **Does `onLoad` run?** If it does, the model is there. Look for a `modelTransform` that moves it
  away or makes it tiny.
- **Is it a web page?** There is no web renderer.
- **Is it a model for this platform?** iOS needs `ios` and a `.usdz`. Android needs `android` and a
  `.glb`.

## What the messages mean

| Message | What to do |
| --- | --- |
| `No model was given for this platform.` | Set both `ios` and `android` in `model`. |
| `The model could not be opened. Is it a .glb file?` | Export a `.glb`. A `.gltf` with separate files doesn't work. |
| `The model has nothing to show.` | The `.usdz` has no meshes. Check what you exported. |
| `The model has no part called "…" to put a label on.` | The key in `labels` has to match the name in the model exactly, including capital letters. |
| `modelTransform doesn't support "…".` | Use one of the [steps](./motion#steps). The model keeps its last good transform. |
| `"…" in modelTransform needs an angle such as "45deg" or "1.5rad".` | Angles are texts with a unit, not numbers. |

## It looks wrong

### The model lies on its back on iOS

Export the `.usdz` again with [Convert Orientation](./models#export) on.

### The text on a label is stretched

The part has a scale that isn't applied. In Blender, select it, press Ctrl+A and choose **Rotation &
Scale**. Then export again.

### A label is a plain block on Android

The material of the part isn't transparent. Connect the image's **Alpha** to the material's
[Alpha](./models#add-a-part-for-a-label).

### The edges are cut off

The model needs more room when it turns or moves. Make the view taller, or `fill` smaller.

### The model is too dark

Very metallic parts mostly show reflections, so they turn dark between the lights. Use a lower
metallic, a higher roughness, or a lighter base color.

### Parts are missing on one platform

The file may use an effect that platform doesn't support. Keep to base color, metallic and
roughness.

## It doesn't move

- **It doesn't sway or spin:** is Reduce Motion on, or are animations off on Android? The model holds
  still then.
- **It can't be dragged:** `flat` and `manual` don't allow it. Inside a vertical scroll view, start
  sideways.

## Still stuck?

[Open an issue](https://github.com/benjaminharringtonrose/expo-specular/issues) with the message from
`onError`, the platform, and the model if you can share it.
