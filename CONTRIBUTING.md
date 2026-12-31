# Contributing

```sh
npm install
npm run check          # lint, build, types, JavaScript tests, package
npm run test:ios       # Swift tests, on a Mac, without a simulator
npm run test:android   # Kotlin tests, through the example app
```

| Folder | What is in it |
| --- | --- |
| `packages/expo-specular` | The library |
| `example` | An Expo app with a playground, and the recipes from the docs |
| `docs` | The website |
| `scripts` | Builds the example models, and helpers |

## Running the example

```sh
npm run build
npm run ios -w expo-specular-example     # or: npm run android
```

`example/ios` and `example/android` are generated and not in git. Delete them after changing
`app.json`.

## The website

```sh
npm run docs
```

The pages are Markdown, in `docs`. Code in them comes from real files where possible, such as
`example/recipes`, so it's type-checked and can be tried in the example app. Changes on `main` are
published by themselves.

## Two copies of the core

`ios/Core` and `android/.../core` hold the same code in Swift and Kotlin: how the model moves, where
the camera stands, and how `modelTransform` is read. They don't know about SceneKit or Filament.
Change both together.

`fixtures/motion.json` holds both to the same numbers. After a deliberate change to the motion, record
new ones and look at the difference:

```sh
RECORD=1 npm run test:ios
```

The light is only written in Swift, in `StudioLight.swift`. SceneKit works out the reflections while the
app runs. In Filament that froze the app for over a second, so Android gets them ready-made, in
`android/src/main/assets/expo-specular/studio.bin`. The command above also writes that file, and a test
fails when it doesn't match the light.

## Making a change

1. Add a test that fails without your change.
2. Try native changes on both platforms.
3. Run `npm run changeset` if users will notice the change. Describe it for them, not for us.

## Releasing

Merging a change that has a changeset to `main` opens a "Version packages" pull request. Merging that
one publishes to npm, and creates the GitHub release.

GitHub holds the checks on that pull request, because a workflow opened it. Press **Approve workflows
to run** on it first.

This relies on three settings:

- On npm, the package trusts this repository's `release.yml`, and allows it to `npm publish`. npm only
  offers that for packages that exist, so the first version has to be published by hand.
- In the repository settings, under Actions, workflows may create pull requests.
- The repository variable `NPM_RELEASE` is `true`. Set it to anything else to stop releases.
