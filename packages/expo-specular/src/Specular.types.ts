import type { ColorValue, ViewProps } from 'react-native';

/**
 * - `idle`: faces the camera and sways a little. People can turn it, and `afterDrag` says what happens then.
 * - `spinning`: turns without stopping. People can throw it either way.
 * - `flat`: faces the camera with no perspective, so it looks like a picture. It can't be turned.
 * - `manual`: goes to the front and holds still, so only `modelTransform` moves it. It can't be turned.
 */
export type SpecularMode = 'idle' | 'spinning' | 'flat' | 'manual';

/**
 * One step of a `ModelTransform`. Angles are texts such as `'45deg'` or `'1.5rad'`, and distances are
 * in points. `matrix` takes 16 numbers, columns first.
 */
export type ModelTransformStep =
  | { rotate: string }
  | { rotateX: string }
  | { rotateY: string }
  | { rotateZ: string }
  | { scale: number }
  | { scaleX: number }
  | { scaleY: number }
  | { scaleZ: number }
  | { translateX: number }
  | { translateY: number }
  | { translateZ: number }
  | { matrix: number[] };
export type ModelTransform = readonly ModelTransformStep[];

/** The number `require('./model.glb')` gives, or a `file://` or `https://` address. */
export type ModelSource = number | string;

export type SpecularLabel = {
  /** An empty text hides the part it goes on. */
  text: string;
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
  /**
   * Texts to draw onto the model, by the name of the flat part each one goes on.
   * Parts without a label look the way they do in the file.
   */
  labels?: Record<string, SpecularLabel>;
  /** What the model is doing. Changing it starts a native transition. @default 'idle' */
  mode?: SpecularMode;
  /**
   * Moves the model itself, with the syntax and the directions of the `transform` style. It applies
   * at once, around the middle of the model, on top of what `mode` does. Use `mode="manual"` to be
   * the only one who moves it.
   */
  modelTransform?: ModelTransform;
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
  /** The model and its labels are ready to be seen. A good moment to hide a launch screen. */
  onLoad?: () => void;
  onError?: (event: SpecularErrorEvent) => void;
  /** A transition started by changing `mode` has finished. */
  onTransitionEnd?: (event: TransitionEndEvent) => void;
};
