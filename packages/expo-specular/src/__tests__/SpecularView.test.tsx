import { act, render, screen } from '@testing-library/react-native';
import { Asset } from 'expo-asset';
import { Platform, processColor } from 'react-native';

import { SpecularView } from '../index';

jest.mock('expo', () => {
  const { View } = jest.requireActual('react-native');
  return { requireNativeView: () => View };
});
jest.mock('expo-asset', () => ({ Asset: { fromModule: jest.fn(), fromURI: jest.fn() } }));

const fromModule = Asset.fromModule as jest.Mock;
const fromURI = Asset.fromURI as jest.Mock;
const local = { ios: 'file:///card.usdz', android: 'file:///card.glb' };
const native = () => screen.getByTestId('card').props;

beforeEach(() => jest.resetAllMocks());

if (Platform.OS === 'web') {
  it('reports that the web is not supported', async () => {
    const onError = jest.fn();
    await render(<SpecularView model={local} onError={onError} />);
    expect(onError).toHaveBeenCalledTimes(1);
  });
} else {
  const platform = Platform.OS as 'ios' | 'android';

  it('sends this platform its own file, and the defaults', async () => {
    await render(<SpecularView testID="card" model={local} />);
    expect(native()).toMatchObject({
      modelUri: local[platform],
      labels: {},
      mode: 'idle',
      spinSpeed: 90,
      fill: 0.8,
      gestureEnabled: true,
      afterDrag: 'return',
    });
  });

  it('sends the transform as it is, so animations can also set it natively', async () => {
    const modelTransform = [{ rotateY: '45deg' }, { scale: 2 }];
    await render(
      <SpecularView testID="card" model={local} mode="manual" modelTransform={modelTransform} />,
    );
    expect(native()).toMatchObject({ mode: 'manual', modelTransform });
  });

  it('sends labels with native colors and reads them out', async () => {
    const labels = {
      Name: { text: 'ADA LOVELACE', color: '#ff0000' },
      Hidden: { text: '' },
      Expiry: { text: '12/29', textAlign: 'right' as const },
    };
    const view = await render(<SpecularView testID="card" model={local} labels={labels} />);
    expect(native().labels).toEqual({
      Name: { text: 'ADA LOVELACE', color: processColor('#ff0000') },
      Hidden: { text: '' },
      Expiry: { text: '12/29', textAlign: 'right' },
    });
    expect(native().accessibilityLabel).toBe('ADA LOVELACE, 12/29');

    await view.rerender(
      <SpecularView testID="card" model={local} labels={labels} accessibilityLabel="Your card" />,
    );
    expect(native().accessibilityLabel).toBe('Your card');
  });

  it('resolves bundled and remote models to files', async () => {
    fromModule.mockReturnValue({ downloadAsync: async () => ({ localUri: 'file:///bundled' }) });
    fromURI.mockReturnValue({ downloadAsync: async () => ({ localUri: 'file:///remote' }) });
    const view = await render(<SpecularView testID="card" model={{ [platform]: 7 }} />);
    await act(async () => {});
    expect(fromModule).toHaveBeenCalledWith(7);
    expect(native().modelUri).toBe('file:///bundled');

    await view.rerender(<SpecularView testID="card" model={{ [platform]: 'https://x.test/m' }} />);
    await act(async () => {});
    expect(native().modelUri).toBe('file:///remote');
  });

  it('shows a model that is already on the device at once', async () => {
    const downloadAsync = jest.fn();
    fromModule.mockReturnValue({ downloaded: true, localUri: 'file:///here', downloadAsync });
    await render(<SpecularView testID="card" model={{ [platform]: 7 }} />);
    expect(native().modelUri).toBe('file:///here');
    expect(downloadAsync).not.toHaveBeenCalled();
  });

  it('ignores a download that finishes after the model has changed', async () => {
    let finish = (_: { localUri: string }) => {};
    fromModule.mockReturnValue({
      downloadAsync: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    });
    const view = await render(<SpecularView testID="card" model={{ [platform]: 1 }} />);
    expect(native().modelUri).toBeUndefined();
    await view.rerender(<SpecularView testID="card" model={local} />);
    await act(async () => finish({ localUri: 'file:///late' }));
    expect(native().modelUri).toBe(local[platform]);
  });

  it('reports a missing model and a failed download', async () => {
    const onError = jest.fn();
    const view = await render(<SpecularView model={{}} onError={onError} />);
    expect(onError).toHaveBeenLastCalledWith({
      message: 'No model was given for this platform.',
    });
    fromURI.mockReturnValue({ downloadAsync: () => Promise.reject(new Error('offline')) });
    await view.rerender(
      <SpecularView model={{ [platform]: 'https://x.test/m' }} onError={onError} />,
    );
    await act(async () => {});
    expect(onError).toHaveBeenLastCalledWith({ message: 'offline' });
  });

  it('unwraps native events', async () => {
    const onTransitionEnd = jest.fn();
    const onError = jest.fn();
    await render(
      <SpecularView
        testID="card"
        model={local}
        onTransitionEnd={onTransitionEnd}
        onError={onError}
      />,
    );
    native().onTransitionEnd({ nativeEvent: { mode: 'flat', target: 3 } });
    native().onError({ nativeEvent: { message: 'broken', target: 3 } });
    expect(onTransitionEnd).toHaveBeenCalledWith({ mode: 'flat' });
    expect(onError).toHaveBeenCalledWith({ message: 'broken' });
  });
}
