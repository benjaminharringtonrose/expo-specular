import { SpecularView } from 'expo-specular';

import { card } from './models';

export function LeaningSpin() {
  return (
    <SpecularView
      style={{ height: 340 }}
      model={card}
      mode="spinning"
      spinSpeed={60}
      fill={0.65}
      modelTransform={[{ rotateZ: '-12deg' }, { rotateX: '15deg' }]}
    />
  );
}
