# Modes

`mode` says what the model is doing. Change it whenever you like, also halfway through a transition.

```tsx
<SpecularView model={card} mode={isLoading ? 'spinning' : 'idle'} />
```

The first mode is where the model starts. Every change after that is a transition, and
`onTransitionEnd` tells you when it has arrived.

## idle

The model faces the camera and sways a little. This is the default.

<Clip name="idle" label="A monster that sways a little" />

People can turn it with a finger. `afterDrag` says what happens when they let go:

- `return`: it turns to its front or back, whichever is closer. This is the default.
- `stay`: it stays exactly where they left it. It can also be turned all the way around in every
  direction.

```tsx
<SpecularView model={card} afterDrag="stay" />
```

Set `gestureEnabled={false}` if people shouldn't turn it.

## spinning

The model turns without stopping, and people can throw it either way.

<Clip name="spinning" label="A monster that spins" />

`spinSpeed` is in degrees per second. A negative number turns the other way.

```tsx
<SpecularView model={card} mode="spinning" spinSpeed={-45} />
```

## flat

The model faces the camera and loses its perspective, until it looks like a picture. It can't be
turned.

<Clip name="flat" label="A spinning card that turns flat, and spins again" />

It's for handing over to an ordinary view. When it ends, the front of the model is exactly centered and
fills the `fill` fraction of the view, so an image of the same size lines up with it.

## manual

The model goes to the front and holds still, so only your code moves it. See
[Your own motion](./motion).

## Good to know

- Inside a vertical scroll view, drags have to start sideways, so the page can still scroll.
  Anywhere else they can start in any direction.
- A turning model needs room. If its edges are cut off, make the view taller or `fill` smaller.
- With Reduce Motion on, or animations off on Android, the model doesn't sway or spin. Changes of
  mode still run, and `onTransitionEnd` is still called.
