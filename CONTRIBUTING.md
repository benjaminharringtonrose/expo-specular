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
| `example` | An Expo app with a debit card |
| `scripts` | Builds the card, and helpers |

## Running the example

```sh
npm run build
npm run ios -w expo-specular-example     # or: npm run android
```

`example/ios` and `example/android` are generated and not in git. Delete them after changing
`app.json`.

## Two copies of the core

`ios/Core` and `android/.../core` hold the same code in Swift and Kotlin: how the model moves, where
the camera stands, and the light. They don't know about SceneKit or Filament. Change both together.

`fixtures/motion.json` holds both to the same numbers. After a deliberate change to the motion, record
new ones and look at the difference:

```sh
RECORD=1 npm run test:ios
```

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
