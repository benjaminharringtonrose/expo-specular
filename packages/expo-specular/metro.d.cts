/**
 * Lets Metro bundle 3D models, so `require('./card.glb')` works. Of a `.glb` and a `.usdz` with the
 * same name, each platform only gets the one it can open.
 */
export function withSpecular<Config extends object>(config: Config): Config;
