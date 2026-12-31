---
"expo-specular": patch
---

Android release builds no longer fail with "Duplicate resources" when the `.glb` and the `.usdz` have the same name. Each platform also only bundles its own file, so apps are smaller.
