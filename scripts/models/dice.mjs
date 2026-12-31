// A die. Opposite sides add up to seven.
import { join, lathe, unit } from './shapes.mjs';
import { writeModel } from './write.mjs';

const ROUND = 0.24;
const FLAT = 1 - ROUND;
const STEPS = 8;

/** Every side as three directions: right, up and out. Side 1 faces the front. */
const sides = [
  { value: 1, right: [1, 0, 0], up: [0, 1, 0], out: [0, 0, 1] },
  { value: 6, right: [-1, 0, 0], up: [0, 1, 0], out: [0, 0, -1] },
  { value: 3, right: [0, 0, -1], up: [0, 1, 0], out: [1, 0, 0] },
  { value: 4, right: [0, 0, 1], up: [0, 1, 0], out: [-1, 0, 0] },
  { value: 2, right: [1, 0, 0], up: [0, 0, -1], out: [0, 1, 0] },
  { value: 5, right: [1, 0, 0], up: [0, 0, 1], out: [0, -1, 0] },
];
const place = ({ right, up, out }, [x, y, z]) =>
  [0, 1, 2].map((k) => right[k] * x + up[k] * y + out[k] * z);

/** From edge to edge. `lean` is how far the surface has turned to the next side. */
const line = [
  ...Array.from({ length: STEPS + 1 }, (_, i) => ({ at: -FLAT, lean: i / STEPS - 1 })),
  ...Array.from({ length: STEPS + 1 }, (_, i) => ({ at: FLAT, lean: i / STEPS })),
].map(({ at, lean }) => ({ at, lean: Math.tan((lean * Math.PI) / 4) }));

const body = join(
  sides.map((side) => {
    const mesh = { positions: [], normals: [], indices: [] };
    line.forEach((y, row) => {
      line.forEach((x, column) => {
        const normal = unit([x.lean, y.lean, 1]);
        const position = [
          x.at + normal[0] * ROUND,
          y.at + normal[1] * ROUND,
          FLAT + normal[2] * ROUND,
        ];
        mesh.positions.push(place(side, position));
        mesh.normals.push(place(side, normal));
        if (row === line.length - 1 || column === line.length - 1) return;
        const a = row * line.length + column;
        const b = a + line.length;
        mesh.indices.push(a, a + 1, b, a + 1, b + 1, b);
      });
    });
    return mesh;
  }),
);

const FAR = 0.44;
const spots = {
  1: [[0, 0]],
  2: [
    [-FAR, FAR],
    [FAR, -FAR],
  ],
  3: [
    [-FAR, FAR],
    [0, 0],
    [FAR, -FAR],
  ],
  4: [
    [-FAR, FAR],
    [FAR, FAR],
    [-FAR, -FAR],
    [FAR, -FAR],
  ],
  5: [
    [-FAR, FAR],
    [FAR, FAR],
    [0, 0],
    [-FAR, -FAR],
    [FAR, -FAR],
  ],
  6: [
    [-FAR, FAR],
    [-FAR, 0],
    [-FAR, -FAR],
    [FAR, FAR],
    [FAR, 0],
    [FAR, -FAR],
  ],
};
const dots = join(
  sides.flatMap((side) =>
    spots[side.value].map(([x, y]) => {
      const radius = side.value === 1 ? 0.24 : 0.17;
      // A very low dome, like a drop of paint.
      const dome = Array.from({ length: 7 }, (_, i) => {
        const angle = ((1 - i / 6) * Math.PI) / 2;
        return [radius * Math.sin(angle), 1 + 0.018 * Math.cos(angle)];
      });
      const mesh = lathe([dome], { steps: 32 });
      return {
        ...mesh,
        positions: mesh.positions.map(([a, b, z]) => place(side, [a + x, b + y, z])),
        normals: mesh.normals.map((normal) => place(side, normal)),
      };
    }),
  ),
);

writeModel('dice', [
  { name: 'Body', mesh: body, color: [0.62, 0.02, 0.035], metallic: 0, roughness: 0.2 },
  { name: 'Dots', mesh: dots, color: [0.9, 0.86, 0.76], metallic: 0, roughness: 0.35 },
]);
