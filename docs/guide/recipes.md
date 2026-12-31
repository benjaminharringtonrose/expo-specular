# Recipes

Every recipe is a file in the
[example app](https://github.com/benjaminharringtonrose/expo-specular/tree/main/example/recipes), and
this page shows that same file. `card` and `monster` come from here:

<<< ../../example/recipes/models.ts

All but the last one need [Reanimated](https://docs.swmansion.com/react-native-reanimated/).

## Flip a card

Tap the card to see its back.

<Clip name="flip" label="A card that flips to its back, and to its front again" />

<<< ../../example/recipes/CardFlip.tsx

## Turn while scrolling

<Clip name="scroll" label="A monster that turns while the list under it scrolls" />

<<< ../../example/recipes/ScrollTurn.tsx

## Follow the phone

The model turns against the phone, so it seems to stay where it is while you look around it.
Simulators have no motion sensor, so try this one on a real phone.

<<< ../../example/recipes/TiltWithPhone.tsx

## Spin and rock

This one is on [Your own motion](./motion#animate-it), together with a version that leans without any
animation code.

## Text that follows an input

<Clip name="labels" label="A name on a card that changes while it is typed" />

<<< ../../example/recipes/LiveLabels.tsx
