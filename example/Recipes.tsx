import { type ComponentType, useState } from 'react';
import { View } from 'react-native';

import { Choices } from './Choices';
import { CardFlip } from './recipes/CardFlip';
import { EndlessSpin } from './recipes/EndlessSpin';
import { LeaningSpin } from './recipes/LeaningSpin';
import { LiveLabels } from './recipes/LiveLabels';
import { ScrollTurn } from './recipes/ScrollTurn';
import { TiltWithPhone } from './recipes/TiltWithPhone';

const rows = [
  ['spin', 'lean', 'flip'],
  ['scroll', 'tilt', 'labels'],
] as const;
type Name = (typeof rows)[number][number];
const recipes: Record<Name, ComponentType> = {
  spin: EndlessSpin,
  lean: LeaningSpin,
  flip: CardFlip,
  scroll: ScrollTurn,
  tilt: TiltWithPhone,
  labels: LiveLabels,
};

/** The code in the docs comes from the files in `recipes`. */
export function Recipes() {
  const [name, setName] = useState<Name>('spin');
  const Recipe = recipes[name];
  return (
    <View style={{ flex: 1, gap: 8 }}>
      {rows.map((row) => (
        <Choices<Name> key={row[0]} options={row} selected={name} onSelect={setName} />
      ))}
      <Recipe />
    </View>
  );
}
