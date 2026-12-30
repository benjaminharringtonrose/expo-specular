/** Lets Metro bundle 3D models, so `require('./card.glb')` works. */
exports.withSpecular = function withSpecular(config) {
  const assetExts = new Set([...(config.resolver?.assetExts ?? []), 'glb', 'usdz']);
  return { ...config, resolver: { ...config.resolver, assetExts: [...assetExts] } };
};
