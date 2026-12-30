# Security

Please report vulnerabilities privately through
[GitHub security advisories](https://github.com/benjaminharringtonrose/expo-specular/security/advisories/new),
not in public issues. Fixes go into the latest release.

Good to know when using the library:

- Models are opened by SceneKit and Filament. Only load models you trust.
- `name` is drawn on the device and never leaves it. It is also the accessibility label, so screen
  readers say it.
- Don't put a full card number in a model or in `name`.
