---
"expo-specular": minor
---

The first model no longer makes an app stutter while it opens:

- iOS gets a new model ready in the background instead of making the whole app wait.
- `onLoad` on Android now waits until the model can really be drawn, so it's safe to hide a launch screen there.
