import { withSpecular } from '../../metro.cjs';

it('adds the model file types and keeps the rest', () => {
  const config = {
    projectRoot: '/app',
    resolver: { assetExts: ['png', 'glb'], sourceExts: ['ts'] },
  };
  expect(withSpecular(config)).toEqual({
    projectRoot: '/app',
    resolver: { assetExts: ['png', 'glb', 'usdz'], sourceExts: ['ts'] },
  });
});
