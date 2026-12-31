// A medal for any achievement: the app writes the number, the unit and the engraving on the back.
import { join, lathe, turned, unit } from './shapes.mjs';
import { blank, plate, writeModel } from './write.mjs';

const arc = (radius, z, r, from, to, steps = 8) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [radius + r * Math.cos(angle), z + r * Math.sin(angle)];
  });
const wave = (angle) => 1 + 0.018 * Math.cos(angle * 24);

const FACE = 0.055;
const ENAMEL = 0.062;
// From the back to the front, around the outside.
const rim = lathe([arc(0.93, 0, 0.1, -90, 90, 20)], { steps: 288, wave });
const step = lathe(
  [
    [
      [0.93, 0.1],
      [0.86, 0.1],
    ],
    [
      [0.86, 0.1],
      [0.83, FACE],
    ],
  ],
  { steps: 288, wave },
);
const enamel = lathe([
  [
    [0.86, ENAMEL],
    [0.665, ENAMEL],
  ],
]);
const ring = lathe([arc(0.65, FACE, 0.026, 0, 180, 10)]);
const dish = lathe([
  [
    [0.64, FACE],
    [0, FACE],
  ],
]);

/** Five points, with a ridge from the middle to every corner. */
function star(cx, cy, size) {
  const mesh = { positions: [], normals: [], indices: [] };
  const corner = (i) => {
    const radius = i % 2 ? size * 0.45 : size;
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle), ENAMEL];
  };
  const top = [cx, cy, ENAMEL + size * 0.45];
  for (let i = 0; i < 10; i++) {
    const [a, b] = [corner(i), corner(i + 1)];
    const [u, v] = [a, b].map((p) => p.map((x, k) => x - top[k]));
    const normal = unit([
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ]);
    mesh.indices.push(mesh.positions.length, mesh.positions.length + 1, mesh.positions.length + 2);
    mesh.positions.push(top, a, b);
    mesh.normals.push(normal, normal, normal);
  }
  return mesh;
}
const stars = join(
  Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * 2 * Math.PI + Math.PI / 2;
    return star(0.75 * Math.cos(angle), 0.75 * Math.sin(angle), i % 3 ? 0.032 : 0.06);
  }),
);

const gold = { color: [0.95, 0.62, 0.2], metallic: 1 };
const text = { picture: 'blank', metallic: 0.2, roughness: 0.4, blend: true };
const lift = FACE + 0.004;
const both = (mesh) => join([mesh, turned(mesh)]);

writeModel(
  'medal',
  [
    { name: 'Rim', mesh: join([rim, both(step), both(ring)]), ...gold, roughness: 0.2 },
    { name: 'Stars', mesh: stars, ...gold, roughness: 0.18 },
    {
      name: 'Dish',
      mesh: both(dish),
      ...gold,
      color: [0.006, 0.012, 0.045],
      metallic: 0.4,
      roughness: 0.3,
    },
    {
      name: 'Enamel',
      mesh: both(enamel),
      color: [0.02, 0.06, 0.3],
      metallic: 0.2,
      roughness: 0.16,
    },
    { name: 'Number', mesh: plate({ width: 1.06, height: 0.62, x: 0, y: 0.09, z: lift }), ...text },
    { name: 'Unit', mesh: plate({ width: 0.8, height: 0.17, x: 0, y: -0.33, z: lift }), ...text },
    {
      name: 'Engraving',
      mesh: turned(plate({ width: 1.12, height: 0.2, x: 0, y: 0.08, z: lift })),
      ...text,
    },
    {
      name: 'Date',
      mesh: turned(plate({ width: 0.9, height: 0.14, x: 0, y: -0.15, z: lift })),
      ...text,
    },
  ],
  { blank },
);
