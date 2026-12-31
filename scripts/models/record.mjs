// A vinyl record. The app writes the title and the artist on its label.
import sharp from 'sharp';
import { join, lathe, turned } from './shapes.mjs';
import { blank, plate, writeModel } from './write.mjs';

const TOP = 0.012;
const LABEL = 0.35;
const HOLE = 0.025;
// The smooth rings between the songs.
const gaps = [0.52, 0.67, 0.83];

const grooves = [];
for (let radius = 0.955; radius >= 0.42; radius -= 0.004) {
  const isGap = gaps.some((gap) => Math.abs(gap - radius) < 0.008);
  const turn = ((0.955 - radius) / 0.02) * 2 * Math.PI;
  grooves.push([radius, TOP + (isGap ? 0 : 0.001 * Math.sin(turn))]);
}
const edge = Array.from({ length: 13 }, (_, i) => {
  const angle = ((i / 12 - 0.5) * Math.PI) / 1;
  return [0.985 + 0.015 * Math.cos(angle), TOP * 1.25 * Math.sin(angle)];
});
const side = lathe(
  [
    [
      [0.985, TOP * 1.25],
      [0.965, TOP * 1.25],
      [0.955, TOP],
    ],
    grooves,
    [
      [0.42, TOP],
      [LABEL, TOP],
    ],
  ],
  { steps: 96 },
);
// Without grooves, because the example never turns the record over.
const back = turned(
  lathe([
    [
      [0.985, TOP * 1.25],
      [LABEL, TOP],
    ],
  ]),
);
const hole = lathe(
  [
    [
      [HOLE, TOP],
      [HOLE, -TOP],
    ],
  ],
  { steps: 48 },
);

const label = lathe(
  [
    [
      [LABEL, TOP + 0.002],
      [HOLE, TOP + 0.002],
    ],
  ],
  { steps: 96 },
);
label.uvs = label.positions.map(([x, y]) => [0.5 + x / LABEL / 2, 0.5 - y / LABEL / 2]);

const picture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-256 -256 512 512">
  <rect x="-256" y="-256" width="512" height="512" fill="#f0643c"/>
  <path d="M-256 -20 H256 V-256 H-256Z" fill="#f7b545"/>
  <circle cy="-20" r="112" fill="#fbe3b0"/>
  <path d="M-256 -20 H256 V256 H-256Z" fill="#c8362f"/>
  <circle r="246" fill="none" stroke="#fbe3b0" stroke-width="5"/>
</svg>`;
const text = { picture: 'blank', metallic: 0, roughness: 0.6, blend: true };
const lift = TOP + 0.004;

writeModel(
  'record',
  [
    {
      name: 'Vinyl',
      mesh: join([side, back, lathe([edge], { steps: 96 }), hole]),
      color: [0.003, 0.003, 0.004],
      metallic: 0,
      roughness: 0.1,
    },
    {
      name: 'Paper',
      mesh: join([label, { ...turned(label) }]),
      picture: 'paper',
      metallic: 0,
      roughness: 0.65,
    },
    {
      name: 'Title',
      mesh: plate({ width: 0.5, height: 0.085, x: 0, y: -0.115, z: lift }),
      ...text,
    },
    {
      name: 'Artist',
      mesh: plate({ width: 0.38, height: 0.055, x: 0, y: -0.2, z: lift }),
      ...text,
    },
  ],
  {
    blank,
    paper: await sharp(Buffer.from(picture), { density: 144 })
      .resize(512)
      .removeAlpha()
      .png()
      .toBuffer(),
  },
);
