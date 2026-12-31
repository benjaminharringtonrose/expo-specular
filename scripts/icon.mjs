// The example's app icon, from the logo of the docs, and its launch screen.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const root = fileURLToPath(new URL('..', import.meta.url));
const logo = readFileSync(`${root}docs/public/icon.svg`);

/** `part` is how much of the picture's width the logo takes. */
async function write(name, size, part, background) {
  const width = Math.round(size * part);
  const picture = await sharp(logo, { density: 2400 }).resize(width).png().toBuffer();
  const canvas = sharp({ create: { width: size, height: size, channels: 4, background } });
  const image = canvas.composite([{ input: picture }]);
  // iOS refuses icons with transparency.
  if (background.alpha === 1) image.removeAlpha();
  await image.png({ compressionLevel: 9 }).toFile(`${root}example/assets/${name}.png`);
}

await write('icon', 1024, 0.66, { r: 11, g: 13, b: 18, alpha: 1 });
// Android cuts its icons into a shape, so the logo stays further from the edges.
await write('icon-android', 1024, 0.44, clear);

// The launch screen is only a color, so nothing has to make way for the model. But without a picture,
// Expo leaves the color out on iOS.
await sharp({ create: { width: 96, height: 96, channels: 4, background: clear } })
  .png()
  .toFile(`${root}example/assets/splash.png`);
