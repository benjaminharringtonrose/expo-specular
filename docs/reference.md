# Props

`SpecularView` takes every `View` prop, and these. Its background is transparent, so put anything
behind it.

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `model` | `{ ios, android }` | | A `.usdz` file for iOS and a `.glb` file for Android. Each is a `require`, a `file://` or an `https://` address. |
| `labels` | `Record<string, SpecularLabel>` | | Texts to draw onto the model. See [Labels](./guide/labels). |
| `mode` | `'idle' \| 'spinning' \| 'flat' \| 'manual'` | `'idle'` | What the model is doing. See [Modes](./guide/modes). |
| `modelTransform` | `ModelTransform` | | Moves the model itself. See [Your own motion](./guide/motion). |
| `spinSpeed` | `number` | `90` | Degrees per second while `spinning`. Negative turns the other way. |
| `fill` | `number` | `0.8` | How much of the view the front of the model fills, from 0 to 1. |
| `gestureEnabled` | `boolean` | `true` | Lets people turn the model with a finger. |
| `afterDrag` | `'return' \| 'stay'` | `'return'` | What happens after a drag while `idle`. |
| `onLoad` | `() => void` | | The model is ready to be seen. A good moment to [hide the launch screen](./guide/recipes#open-the-app-in-one-go). |
| `onError` | `({ message }) => void` | | Something is wrong with the model, a label or a transform. See [Troubleshooting](./guide/troubleshooting#what-the-messages-mean). |
| `onTransitionEnd` | `({ mode }) => void` | | A transition started by changing `mode` has finished. |

## Types

All of these can be imported from `expo-specular`.

<<< ../packages/expo-specular/src/Specular.types.ts
