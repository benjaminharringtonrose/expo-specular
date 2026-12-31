const { existsSync } = require('node:fs');

/** The file each platform can't open, and the one it uses instead. */
const unused = {
  android: { extension: /\.usdz$/, instead: '.glb' },
  ios: { extension: /\.glb$/, instead: '.usdz' },
};

/**
 * Lets Metro bundle 3D models, so `require('./card.glb')` works.
 *
 * `card.glb` and `card.usdz` are the same model, so each platform only gets its own. That keeps apps
 * small, and Android needs it: its release builds fail when two files only differ in their extension.
 */
exports.withSpecular = function withSpecular(config) {
  const assetExts = new Set([...(config.resolver?.assetExts ?? []), 'glb', 'usdz']);
  const resolveRequest = config.resolver?.resolveRequest;
  return {
    ...config,
    resolver: {
      ...config.resolver,
      assetExts: [...assetExts],
      resolveRequest(context, name, platform) {
        const resolution = (resolveRequest ?? context.resolveRequest)(context, name, platform);
        const file = resolution.type === 'assetFiles' ? resolution.filePaths[0] : undefined;
        const other = unused[platform];
        if (file && other?.extension.test(file)) {
          if (existsSync(file.replace(other.extension, other.instead))) return { type: 'empty' };
        }
        return resolution;
      },
    },
  };
};
