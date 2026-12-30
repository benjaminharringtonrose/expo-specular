import { requireNativeView } from 'expo';
import type { ComponentType } from 'react';
import type { NativeSyntheticEvent } from 'react-native';
import { Platform, processColor } from 'react-native';

import type { PhaseEndEvent, SpecularErrorEvent, SpecularViewProps } from './Specular.types';
import { useModelUri } from './useModelUri';

type NativeProps = Omit<
  SpecularViewProps,
  'model' | 'nameStyle' | 'onLoad' | 'onError' | 'onPhaseEnd'
> & {
  modelUri?: string;
  nameStyle?: object;
  onLoad?: () => void;
  onError?: (event: NativeSyntheticEvent<SpecularErrorEvent>) => void;
  onPhaseEnd?: (event: NativeSyntheticEvent<PhaseEndEvent>) => void;
};

const NativeView: ComponentType<NativeProps> = requireNativeView('Specular');

/** Shows a 3D model. Everything that moves runs natively. */
export function SpecularView({
  model,
  name,
  nameStyle,
  nameSurface = 'NameSurface',
  phase = 'idle',
  spinSpeed = 90,
  fill = 0.8,
  gestureEnabled = true,
  afterDrag = 'return',
  onLoad,
  onError,
  onPhaseEnd,
  ...viewProps
}: SpecularViewProps) {
  const modelUri = useModelUri(Platform.OS === 'ios' ? model.ios : model.android, (message) =>
    onError?.({ message }),
  );
  return (
    <NativeView
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      {...viewProps}
      modelUri={modelUri}
      name={name}
      nameStyle={nameStyle && { ...nameStyle, color: processColor(nameStyle.color) ?? undefined }}
      nameSurface={nameSurface}
      phase={phase}
      spinSpeed={spinSpeed}
      fill={fill}
      gestureEnabled={gestureEnabled}
      afterDrag={afterDrag}
      onLoad={() => onLoad?.()}
      onError={({ nativeEvent }) => onError?.({ message: nativeEvent.message })}
      onPhaseEnd={({ nativeEvent }) => onPhaseEnd?.({ phase: nativeEvent.phase })}
    />
  );
}
