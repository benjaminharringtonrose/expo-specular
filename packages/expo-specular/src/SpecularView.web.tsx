import { useEffect } from 'react';
import { View } from 'react-native';

import type { SpecularViewProps } from './Specular.types';

/** There is no web renderer. Takes up its space and reports an error, so the app can show a picture. */
export function SpecularView({
  model: _model,
  name,
  nameStyle: _nameStyle,
  nameSurface: _nameSurface,
  phase: _phase,
  spinSpeed: _spinSpeed,
  fill: _fill,
  gestureEnabled: _gestureEnabled,
  onLoad: _onLoad,
  onError,
  onPhaseEnd: _onPhaseEnd,
  ...viewProps
}: SpecularViewProps) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: reports once
  useEffect(() => {
    onError?.({ message: 'expo-specular does not support the web.' });
  }, []);
  return <View accessibilityLabel={name} {...viewProps} />;
}
