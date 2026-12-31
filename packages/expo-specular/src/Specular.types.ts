import type { ColorValue, ViewProps } from 'react-native';

/**
 * - `idle`: faces the camera and sways a little. People can turn it, and `afterDrag` says what happens then.
 * - `spinning`: turns without stopping. People can throw it either way.
 * - `flat`: faces the camera with no perspective, so it looks like a picture. It can't be turned.
 */
export type SpecularMode = 'idle' | 'spinning' | 'flat';

/** The number `require('./model.glb')` gives, or a `file://` or `https://` address. */
export type ModelSource = number | string;

export type NameStyle = {
  /** @default '#ffffff' */
  color?: ColorValue;
  /** A font the app has loaded, for example with `expo-font`. Uses the system font by default. */
  fontFamily?: string;
  /** Space between letters, as a fraction of the font size. @default 0.08 */
  letterSpacing?: number;
  /** @default 'left' */
  textAlign?: 'left' | 'center' | 'right';
};

export type TransitionEndEvent = { mode: SpecularMode };
export type SpecularErrorEvent = { message: string };

export type SpecularViewProps = ViewProps & {
  /** A `.usdz` file for iOS and a `.glb` file for Android. */
  model: { ios?: ModelSource; android?: ModelSource };
  /** Drawn onto the part of the model called `nameSurface`. Leave it out to hide that part. */
  name?: string;
  nameStyle?: NameStyle;
  /** The name of the flat part of the model that shows `name`. @default 'NameSurface' */
  nameSurface?: string;
  /** What the model is doing. Changing it starts a native transition. @default 'idle' */
  mode?: SpecularMode;
  /** Degrees per second while `spinning`. Negative turns the other way. @default 90 */
  spinSpeed?: number;
  /** How much of the view the front of the model fills, from 0 to 1. @default 0.8 */
  fill?: number;
  /** Lets people turn the model with a finger. @default true */
  gestureEnabled?: boolean;
  /**
   * What happens when someone lets go of the model while it is `idle`.
   * - `return`: it turns to its front or back, whichever is closer.
   * - `stay`: it stays exactly where they left it.
   * @default 'return'
   */
  afterDrag?: 'return' | 'stay';
  /** The model and its name are ready and on screen. */
  onLoad?: () => void;
  onError?: (event: SpecularErrorEvent) => void;
  /** A transition started by changing `mode` has finished. */
  onTransitionEnd?: (event: TransitionEndEvent) => void;
};
