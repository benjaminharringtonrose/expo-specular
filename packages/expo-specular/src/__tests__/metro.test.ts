import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { withSpecular } from '../../metro.cjs';

const folder = mkdtempSync(join(tmpdir(), 'specular-'));
for (const name of ['card.glb', 'card.usdz', 'chair.glb', 'lamp.usdz']) {
  writeFileSync(join(folder, name), '');
}

// Metro calls this, so the helper's own types don't mention it.
type Resolve = (context: object, name: string, platform: string) => object;
const context = {
  resolveRequest: (_: object, name: string) => ({
    type: 'assetFiles',
    filePaths: [join(folder, name)],
  }),
};
const resolverOf = (config: object) =>
  (withSpecular(config) as { resolver: { resolveRequest: Resolve } }).resolver.resolveRequest;

it('adds the model file types and keeps the rest', () => {
  const config = {
    projectRoot: '/app',
    resolver: { assetExts: ['png', 'glb'], sourceExts: ['ts'] },
  };
  expect(withSpecular(config)).toEqual({
    projectRoot: '/app',
    resolver: {
      assetExts: ['png', 'glb', 'usdz'],
      sourceExts: ['ts'],
      resolveRequest: expect.any(Function),
    },
  });
});

it.each([
  ['ios', 'card.glb'],
  ['android', 'card.usdz'],
])('leaves the file for the other platform out on %s', (platform, name) => {
  expect(resolverOf({})(context, name, platform)).toEqual({ type: 'empty' });
});

it.each([
  ['ios', 'card.usdz'],
  ['android', 'card.glb'],
  // Without a twin it can be for something else in the app.
  ['ios', 'chair.glb'],
  ['android', 'lamp.usdz'],
  ['web', 'card.glb'],
])('keeps the rest on %s: %s', (platform, name) => {
  expect(resolverOf({})(context, name, platform)).toEqual({
    type: 'assetFiles',
    filePaths: [join(folder, name)],
  });
});

it("still asks the app's own resolver", () => {
  const resolveRequest = jest.fn(() => ({ type: 'sourceFile', filePath: '/app/index.ts' }));
  expect(resolverOf({ resolver: { resolveRequest } })(context, './index', 'ios')).toEqual({
    type: 'sourceFile',
    filePath: '/app/index.ts',
  });
  expect(resolveRequest).toHaveBeenCalledWith(context, './index', 'ios');
});
