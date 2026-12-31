// The example's bank cards.
import sharp from 'sharp';
import { blank, plate, writeModel } from './write.mjs';

// Meters. A real card is 85.6 by 53.98 mm. This one is slightly thicker, so its edge catches light.
const W = 0.0856;
const H = 0.05398;
const D = 0.001;
const RADIUS = 0.00318;
const BEVEL = 0.00018;

// ---- Shape

/** Points around a rounded rectangle, counterclockwise seen from the front. */
function outline(width, height, radius, steps = 16) {
  const corners = [
    [width / 2 - radius, height / 2 - radius, 0],
    [-width / 2 + radius, height / 2 - radius, 90],
    [-width / 2 + radius, -height / 2 + radius, 180],
    [width / 2 - radius, -height / 2 + radius, 270],
  ];
  return corners.flatMap(([x, y, start]) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = ((start + (i / steps) * 90) * Math.PI) / 180;
      const nx = Math.cos(angle);
      const ny = Math.sin(angle);
      return { x: x + nx * radius, y: y + ny * radius, nx, ny };
    }),
  );
}

/** A flat, filled outline. `v` runs down, like in glTF. */
function face(points, z, facing, width, height, cx = 0, cy = 0) {
  const mesh = { positions: [], normals: [], uvs: [], indices: [] };
  for (const { x, y } of [{ x: 0, y: 0 }, ...points]) {
    mesh.positions.push([x + cx, y + cy, z]);
    mesh.normals.push([0, 0, facing]);
    mesh.uvs.push([0.5 + (facing * x) / width, 0.5 - y / height]);
  }
  for (let i = 0; i < points.length; i++) {
    const a = i + 1;
    const b = ((i + 1) % points.length) + 1;
    mesh.indices.push(...(facing > 0 ? [0, a, b] : [0, b, a]));
  }
  return mesh;
}

/** The rim, with a small bevel on both sides. */
function rim() {
  const outer = outline(W, H, RADIUS);
  const inner = outline(W - 2 * BEVEL, H - 2 * BEVEL, RADIUS - BEVEL);
  const s = Math.SQRT1_2;
  const rings = [
    { points: inner, z: D / 2, out: s, up: s },
    { points: outer, z: D / 2 - BEVEL, out: s, up: s },
    { points: outer, z: D / 2 - BEVEL, out: 1, up: 0 },
    { points: outer, z: -D / 2 + BEVEL, out: 1, up: 0 },
    { points: outer, z: -D / 2 + BEVEL, out: s, up: -s },
    { points: inner, z: -D / 2, out: s, up: -s },
  ];
  const mesh = { positions: [], normals: [], uvs: [], indices: [] };
  for (const { points, z, out: o, up } of rings) {
    points.forEach(({ x, y, nx, ny }, i) => {
      mesh.positions.push([x, y, z]);
      mesh.normals.push([nx * o, ny * o, up]);
      mesh.uvs.push([i / points.length, 0]);
    });
  }
  const n = outer.length;
  for (const ring of [0, 2, 4]) {
    for (let i = 0; i < n; i++) {
      const a = ring * n + i;
      const b = ring * n + ((i + 1) % n);
      mesh.indices.push(a, a + n, b, b, a + n, b + n);
    }
  }
  return mesh;
}

const faceOutline = outline(W - 2 * BEVEL, H - 2 * BEVEL, RADIUS - BEVEL);
const CHIP = { width: 0.0118, height: 0.0092, x: -0.0275, y: 0.0045 };
// The texts the app draws. The expiry date ends where "debit" ends.
const EXPIRY = { width: 0.016, height: 0.0055, x: 0.02796, y: -0.0083 };
const NAME = { width: 0.052, height: 0.0062, x: -0.0103, y: -0.0192 };
const lift = 0.00004;

// ---- Pictures

const px = 2048;
const py = Math.round((px * H) / W);
const u = px / 85.6; // One millimeter.
const front = ({
  colors,
  title,
  kind,
  number,
}) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${py}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${colors[0]}"/><stop offset=".5" stop-color="${colors[1]}"/><stop offset="1" stop-color="${colors[2]}"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <g fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="${0.25 * u}">
    ${Array.from({ length: 16 }, (_, i) => `<circle cx="${74 * u}" cy="${46 * u}" r="${(8 + i * 5) * u}"/>`).join('')}
  </g>
  <text x="${7 * u}" y="${11.5 * u}" font-family="Helvetica Neue, Helvetica, Arial" font-weight="600" font-size="${6 * u}" fill="#fff">${title}</text>
  <g fill="none" stroke="#fff" stroke-width="${0.55 * u}" stroke-linecap="round">
    ${[1.6, 3, 4.4].map((r) => `<path d="M ${(26 + r * 0.72) * u} ${(22.5 - r * 0.72) * u} A ${r * u} ${r * u} 0 0 1 ${(26 + r * 0.72) * u} ${(22.5 + r * 0.72) * u}"/>`).join('')}
  </g>
  <text x="${7 * u}" y="${37 * u}" font-family="Menlo, monospace" font-size="${4.6 * u}" fill="#fff" fill-opacity=".92">•••• •••• •••• ${number}</text>
  <text x="${78.6 * u}" y="${47.6 * u}" text-anchor="end" font-family="Helvetica Neue, Helvetica, Arial" font-weight="500" font-size="${4 * u}" fill="#fff">${kind}</text>
</svg>`;
const back = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${py}">
  <defs><linearGradient id="g" x1="1" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#33257a"/><stop offset="1" stop-color="#0d6f78"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <rect y="${5 * u}" width="100%" height="${11 * u}" fill="#08080a"/>
  <rect x="${6 * u}" y="${21 * u}" width="${52 * u}" height="${8 * u}" rx="${0.8 * u}" fill="#e9e7df"/>
  <rect x="${60 * u}" y="${21 * u}" width="${12 * u}" height="${8 * u}" rx="${0.8 * u}" fill="#fff"/>
  <text x="${66 * u}" y="${26.6 * u}" text-anchor="middle" font-family="Menlo, monospace" font-size="${4 * u}" fill="#222">•••</text>
  <text x="${6 * u}" y="${47 * u}" font-family="Helvetica Neue, Helvetica, Arial" font-size="${2.3 * u}" fill="#fff" fill-opacity=".7">A sample card made for expo-specular. It is not a real payment card.</text>
</svg>`;
const chip = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="400">
  <rect width="512" height="400" fill="#e3bd6a"/>
  <g fill="none" stroke="#6d5320" stroke-width="9">
    <rect x="176" y="110" width="160" height="180" rx="40"/>
    <path d="M0 140H176M0 260H176M336 140H512M336 260H512M256 0V110M256 290V400"/>
  </g>
</svg>`;
const png = (svg, width) => sharp(Buffer.from(svg)).resize(width).removeAlpha().png().toBuffer();
const pictures = {
  back: await png(back, 1024),
  chip: await png(chip, 256),
  blank,
};

const parts = [
  {
    name: 'Front',
    mesh: face(faceOutline, D / 2, 1, W, H),
    picture: 'front',
    metallic: 0.55,
    roughness: 0.24,
  },
  {
    name: 'Back',
    mesh: face(faceOutline, -D / 2, -1, W, H),
    picture: 'back',
    metallic: 0.3,
    roughness: 0.45,
  },
  { name: 'Rim', mesh: rim(), color: [0.75, 0.78, 0.85], metallic: 1, roughness: 0.25 },
  {
    name: 'Chip',
    mesh: face(
      outline(CHIP.width, CHIP.height, 0.0014),
      D / 2 + lift,
      1,
      CHIP.width,
      CHIP.height,
      CHIP.x,
      CHIP.y,
    ),
    picture: 'chip',
    metallic: 1,
    roughness: 0.3,
  },
  {
    name: 'CardholderName',
    mesh: plate({ ...NAME, z: D / 2 + lift }),
    picture: 'blank',
    metallic: 0,
    roughness: 0.4,
    blend: true,
  },
  {
    name: 'Expiry',
    mesh: plate({ ...EXPIRY, z: D / 2 + lift }),
    picture: 'blank',
    metallic: 0,
    roughness: 0.4,
    blend: true,
  },
];

const cards = {
  card: {
    colors: ['#3b2a8c', '#1f4fa8', '#0f8f94'],
    title: 'specular',
    kind: 'debit',
    number: '4242',
  },
  'card-travel': {
    colors: ['#c2324b', '#e0653a', '#eda03c'],
    title: 'voyage',
    kind: 'travel',
    number: '1881',
  },
  'card-black': {
    colors: ['#24262c', '#15161a', '#2b2d34'],
    title: 'obsidian',
    kind: 'credit',
    number: '0077',
  },
};
for (const [file, look] of Object.entries(cards)) {
  const width = file === 'card' ? 2048 : 1024;
  writeModel(file, parts, { ...pictures, front: await png(front(look), width) });
}
