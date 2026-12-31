import { requireNativeView } from 'expo';
import type { ComponentType } from 'react';
import type { NativeSyntheticEvent } from 'react-native';
import { Platform } from 'react-native';
import { describeLabels, toNativeLabels } from './labels';
import type { SpecularErrorEvent, SpecularViewProps, TransitionEndEvent } from './Specular.types';
import { useModelUri } from './useModelUri';

type NativeProps = Omit<
  SpecularViewProps,
  'model' | 'labels' | 'onLoad' | 'onError' | 'onTransitionEnd'
> & {
  modelUri?: string;
  labels: object;
  onLoad?: () => void;
  onError?: (event: NativeSyntheticEvent<SpecularErrorEvent>) => void;
  onTransitionEnd?: (event: NativeSyntheticEvent<TransitionEndEvent>) => void;
};

const NativeView: ComponentType<NativeProps> = requireNativeView('Specular');

/** Shows a 3D model. Everything that moves runs natively. */
export function SpecularView({
  model,
  labels,
  mode = 'idle',
  spinSpeed = 90,
  fill = 0.8,
  gestureEnabled = true,
  afterDrag = 'return',
  onLoad,
  onError,
  onTransitionEnd,
  ...viewProps
}: SpecularViewProps) {
  const modelUri = useModelUri(Platform.OS === 'ios' ? model.ios : model.android, (message) =>
    onError?.({ message }),
  );
  return (
    <NativeView
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeLabels(labels)}
      {...viewProps}
      modelUri={modelUri}
      labels={toNativeLabels(labels)}
      mode={mode}
      spinSpeed={spinSpeed}
      fill={fill}
      gestureEnabled={gestureEnabled}
      afterDrag={afterDrag}
      onLoad={() => onLoad?.()}
      onError={({ nativeEvent }) => onError?.({ message: nativeEvent.message })}
      onTransitionEnd={({ nativeEvent }) => onTransitionEnd?.({ mode: nativeEvent.mode })}
    />
  );
}
