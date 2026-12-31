import { processColor } from 'react-native';

import type { SpecularViewProps } from './Specular.types';

type Labels = SpecularViewProps['labels'];

/** What a screen reader says when the app doesn't set `accessibilityLabel`. */
export function describeLabels(labels: Labels = {}) {
  const texts = Object.values(labels).map(({ text }) => text);
  return texts.filter(Boolean).join(', ') || undefined;
}

/** Turns the colors into the numbers that native code reads. */
export function toNativeLabels(labels: Labels = {}) {
  return Object.fromEntries(
    Object.entries(labels).map(([part, label]) => [
      part,
      { ...label, color: processColor(label.color) ?? undefined },
    ]),
  );
}
