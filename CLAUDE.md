# expo-specular

Expo module with a native 3D view: SceneKit on iOS, Filament on Android. JavaScript sends the
model, the labels and the mode. Everything that moves runs natively.

## Layout

| Path | What |
| --- | --- |
| `packages/expo-specular/src/` | The React component. Turns a `model` into a file on the device |
| `.../ios/`, `.../android/` | The native views. `Core` and `core` are the same logic in Swift and Kotlin |
| `.../fixtures/` | Recorded motion and transforms that both copies must match |
| `.../native-tests/ios/` | Swift package that tests `ios/Core` on a Mac. Not published |
| `example/` | Expo app with a debit card, a monster and an atomic nucleus. Needs a development build |
| `example/ideas/` | What an app could use the library for: dice, a medal, a record player and a wallet |
| `example/recipes/` | Small components that the docs show as they are, so keep them short and self-contained |
| `docs/` | The VitePress site. Published from `main` by `docs.yml` |
| `scripts/models/` | Builds the example's models as `.glb` and `.usdz`. Run `npm run models` |
| `scripts/icon.mjs` | Makes the example's app icon and launch screen from the logo. Run `npm run icon` |

## Commands

```sh
npm run check          # what CI runs for JavaScript
npm run test:ios       # Swift core
npm run test:android   # Kotlin core
npm run lint:swift
npm run docs           # the site, while you write
npm run docs:build     # also fails on dead links
```

The example reads `build/`, so run `npm run build` after changing `src/`.

## Rules that are easy to break

- **Change Swift and Kotlin together**, then `RECORD=1 npm run test:ios` if the motion should differ.
- **iOS uses SceneKit, not RealityKit, on purpose.** RealityKit was tried first. With two `ARView`s
  on screen, one often stays empty (seen on iOS 17, 18 and 26). `RealityRenderer` can crash in
  `AssetManager::updateLoadRequests` when one view draws while another loads. Before going back, mount
  and unmount three views twice a second for a minute.
- **Whatever changes the picture must call `redraw()`.** Views stop drawing while nothing moves, and look
  for work again only then. They also skip drawing while they're off screen.
- **Android's light is a file that `RECORD=1 npm run test:ios` makes** from `StudioLight.swift`. Don't
  bring back `filament-utils` to work it out in the app: that froze the first screen.
- **`Core` never imports SceneKit, Filament, UIKit or Android.** Its tests run without a device.
- **Filament stays at 1.75.1** until Expo's Kotlin compiler can read Kotlin 2.4 libraries.
- **Filament objects are only used on the main thread**, and destroyed in `SpecularView.destroy()`.
- **The first `mode` is a starting point, not a transition.** It must not call `onTransitionEnd`.
- **`onLoad` means the model can be drawn right away.** The first picture is slow to prepare, so iOS uses
  `prepare` and Android draws one out of sight (`warmUp`). Apps hide their launch screen on `onLoad`, and
  while that shows, Android's view has no surface.
- **`modelTransform` goes to native code as it is.** Reanimated sets it on the UI thread, past
  `SpecularView.tsx`, so anything JavaScript did to it first would be skipped.
- **`flat` ends exactly at the front, without rounding errors**, because apps swap in a picture there.

- **The README is also the npm page.** Links and pictures in it need full addresses.
- **Props are described in `docs/reference.md` and in `Specular.types.ts`.** Change both.

## Style

Biome formats JavaScript and `swift format` formats Swift. Comments say why, not what. Text for users
is plain and short, in sentence case. Add a changeset when users will notice a change.
