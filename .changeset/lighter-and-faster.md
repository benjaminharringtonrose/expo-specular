---
"expo-specular": minor
---

Lighter and faster:

- Android no longer freezes for over a second when the first model appears, and apps get about 1.4 MB smaller.
- Models that are scrolled away or hidden stop drawing, and models that only sway draw half as often.
- Changing a label is several times faster.
- A steady spin moves evenly at every frame rate.
- Models that are already on the device show up without waiting.

Fixes:

- Turning off `gestureEnabled` or changing the model during a drag no longer leaves the model stuck on Android.
- A second finger no longer makes the model jump on Android.
- Changing the model back and forth quickly no longer loads it twice on iOS.
