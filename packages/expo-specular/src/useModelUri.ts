import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';

import type { ModelSource } from './Specular.types';

/** Finds the model on the device, downloading it first when needed. */
export function useModelUri(source: ModelSource | undefined, onError: (message: string) => void) {
  const [loaded, setLoaded] = useState<{ source: ModelSource; uri: string }>();
  const report = useRef(onError);
  useEffect(() => {
    report.current = onError;
  });

  useEffect(() => {
    if (source === undefined) {
      report.current('No model was given for this platform.');
      return;
    }
    if (typeof source === 'string' && source.startsWith('file://')) {
      setLoaded({ source, uri: source });
      return;
    }
    let isCurrent = true;
    const asset = typeof source === 'number' ? Asset.fromModule(source) : Asset.fromURI(source);
    asset.downloadAsync().then(
      ({ localUri }) => {
        if (!isCurrent) return;
        if (localUri) setLoaded({ source, uri: localUri });
        else report.current('The model could not be saved on the device.');
      },
      (error: unknown) => {
        if (isCurrent) report.current(error instanceof Error ? error.message : String(error));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [source]);

  // Until the new model is here, show nothing rather than the old one.
  return loaded?.source === source ? loaded?.uri : undefined;
}
