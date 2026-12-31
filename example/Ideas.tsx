import { type ComponentType, useState } from 'react';
import { View } from 'react-native';

import { Choices } from './Choices';
import { Dice } from './ideas/Dice';
import { Medal } from './ideas/Medal';
import { Record as RecordPlayer } from './ideas/Record';
import { Wallet } from './ideas/Wallet';

const names = ['dice', 'medal', 'record', 'wallet'] as const;
type Name = (typeof names)[number];
const ideas: Record<Name, ComponentType> = {
  dice: Dice,
  medal: Medal,
  record: RecordPlayer,
  wallet: Wallet,
};

/** What an app could use the library for. */
export function Ideas() {
  const [name, setName] = useState<Name>('dice');
  const Idea = ideas[name];
  return (
    <View style={{ flex: 1 }}>
      <Choices options={names} selected={name} onSelect={setName} />
      <Idea />
    </View>
  );
}
