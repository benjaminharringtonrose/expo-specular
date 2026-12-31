// A friendly monster that holds a sign. Every part is a distance function: how far a point is from
// the surface, negative inside. That makes it easy to melt shapes together.
import { blank, plate, writeModel } from './write.mjs';

const clamp = (v, low, high) => Math.min(Math.max(v, low), high);
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mirror = ([x, y, z]) => [Math.abs(x), y, z];

// ---- Shapes

const ball = (p, center, radius) => Math.hypot(...minus(p, center)) - radius;

function egg(p, center, radii) {
  const d = minus(p, center);
  const a = Math.hypot(d[0] / radii[0], d[1] / radii[1], d[2] / radii[2]);
  const b = Math.hypot(d[0] / radii[0] ** 2, d[1] / radii[1] ** 2, d[2] / radii[2] ** 2);
  return b === 0 ? -Math.min(...radii) : (a * (a - 1)) / b;
}

/** A rod with round ends that can get thinner. */
function rod(p, from, to, r1, r2 = r1) {
  const along = minus(to, from);
  const d = minus(p, from);
  const t = clamp(
    (d[0] * along[0] + d[1] * along[1] + d[2] * along[2]) /
      (along[0] ** 2 + along[1] ** 2 + along[2] ** 2),
    0,
    1,
  );
  return Math.hypot(...d.map((v, k) => v - along[k] * t)) - (r1 + (r2 - r1) * t);
}

function board(p, center, half, round) {
  const q = minus(p, center).map((v, k) => Math.abs(v) - half[k] + round);
  return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - round;
}

/** Joins two shapes with a soft seam. */
function melt(a, b, softness) {
  const h = clamp(0.5 + (0.5 * (b - a)) / softness, 0, 1);
  return b + (a - b) * h - softness * h * (1 - h);
}

/** A rod along a curve through three points. */
function curve(p, [a, b, c], r1, r2, steps = 28) {
  const at = (t) => a.map((v, k) => (1 - t) ** 2 * v + 2 * t * (1 - t) * b[k] + t * t * c[k]);
  let distance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < steps; i++) {
    const [t, u] = [i / steps, (i + 1) / steps];
    distance = Math.min(distance, rod(p, at(t), at(u), r1 + (r2 - r1) * t, r1 + (r2 - r1) * u));
  }
  return distance;
}

/** Turns a distance function into triangles, with one point in every cell the surface crosses. */
function surface(shape, low, high, cell) {
  const n = low.map((v, k) => Math.ceil((high[k] - v) / cell) + 1);
  const at = (i, j, k) => [low[0] + i * cell, low[1] + j * cell, low[2] + k * cell];
  const index = (i, j, k) => i + n[0] * (j + n[1] * k);
  const values = new Float64Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++) values[index(i, j, k)] = shape(at(i, j, k));

  const slope = (p) => {
    const e = cell / 50;
    return [0, 1, 2].map((k) => {
      const [a, b] = [[...p], [...p]];
      a[k] += e;
      b[k] -= e;
      return (shape(a) - shape(b)) / (2 * e);
    });
  };
  const mesh = { positions: [], normals: [], indices: [] };
  const points = new Int32Array(values.length).fill(-1);
  const corners = Array.from({ length: 8 }, (_, c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  for (let k = 0; k < n[2] - 1; k++) {
    for (let j = 0; j < n[1] - 1; j++) {
      for (let i = 0; i < n[0] - 1; i++) {
        const v = corners.map(([a, b, c]) => values[index(i + a, j + b, k + c)]);
        if (v.every((x) => x < 0) || v.every((x) => x >= 0)) continue;
        const sum = [0, 0, 0];
        let crossings = 0;
        for (let a = 0; a < 8; a++) {
          for (const bit of [1, 2, 4]) {
            const b = a | bit;
            if (b === a || v[a] < 0 === v[b] < 0) continue;
            const t = v[a] / (v[a] - v[b]);
            for (const d of [0, 1, 2])
              sum[d] += corners[a][d] + (corners[b][d] - corners[a][d]) * t;
            crossings++;
          }
        }
        const p = at(i, j, k).map((x, d) => x + (sum[d] / crossings) * cell);
        // Move the point onto the real surface, which removes the stairs.
        for (let round = 0; round < 3; round++) {
          const s = slope(p);
          const step = clamp(shape(p) / Math.max(Math.hypot(...s) ** 2, 0.1), -cell / 4, cell / 4);
          for (const d of [0, 1, 2]) p[d] -= s[d] * step;
        }
        const s = slope(p);
        const size = Math.hypot(...s) || 1;
        points[index(i, j, k)] = mesh.positions.length;
        mesh.positions.push(p);
        mesh.normals.push(s.map((x) => x / size));
      }
    }
  }
  for (let k = 1; k < n[2] - 1; k++) {
    for (let j = 1; j < n[1] - 1; j++) {
      for (let i = 1; i < n[0] - 1; i++) {
        const inside = values[index(i, j, k)] < 0;
        const sides = [
          [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1],
          ],
          [
            [0, 1, 0],
            [0, 0, 1],
            [1, 0, 0],
          ],
          [
            [0, 0, 1],
            [1, 0, 0],
            [0, 1, 0],
          ],
        ];
        for (const [go, a, b] of sides) {
          if (inside === values[index(i + go[0], j + go[1], k + go[2])] < 0) continue;
          const cellAt = (x, y) =>
            points[
              index(i - a[0] * x - b[0] * y, j - a[1] * x - b[1] * y, k - a[2] * x - b[2] * y)
            ];
          const q = [cellAt(1, 1), cellAt(0, 1), cellAt(0, 0), cellAt(1, 0)];
          if (!inside) q.reverse();
          mesh.indices.push(q[0], q[1], q[2], q[0], q[2], q[3]);
        }
      }
    }
  }
  return mesh;
}

// ---- The monster

const EYE = [0, 0.3, 0.33];
const SIGN = { center: [0, -0.42, 0.68], half: [0.52, 0.17, 0.028] };
const trunk = (p) => egg(p, [0, 0, 0], [0.62, 0.74, 0.5]);

function skin(p) {
  const m = mirror(p);
  let d = trunk(p);
  d = melt(d, rod(m, [0.26, -0.55, 0], [0.28, -0.85, 0.02], 0.17, 0.15), 0.12);
  d = melt(d, egg(m, [0.29, -0.93, 0.13], [0.19, 0.12, 0.26]), 0.06);
  d = melt(
    d,
    curve(
      p,
      [
        [0, -0.5, -0.35],
        [0, -0.75, -0.8],
        [0, -0.3, -0.95],
      ],
      0.17,
      0.05,
    ),
    0.14,
  );
  const arm = curve(
    m,
    [
      [0.52, 0.02, 0.05],
      [0.98, -0.28, 0.25],
      [0.56, -0.42, 0.66],
    ],
    0.12,
    0.09,
  );
  return melt(d, melt(arm, ball(m, [0.52, -0.42, 0.68], 0.125), 0.05), 0.08);
}

/** A sleepy eyelid with a round edge. */
function lid(p) {
  const above = 0.12 - (p[1] - EYE[1]) + 0.25 * (p[2] - EYE[2] - 0.2);
  return -melt(-ball(p, EYE, 0.305), -above, 0.03);
}

/**
 * Paint: a layer over `under`, where `area` is negative. It reaches inside, so it has no thin edges.
 * The grid can't follow a sharp rim, so `round` softens it. Two or three cells is enough.
 */
const paint = (under, area, thickness, round) => (p) =>
  Math.max(-melt(thickness - under(p), -area(p), round), -under(p) - 0.04);

const lip = (x) => -0.03 + 0.45 * x * x;
const mouth = ([x, y, z]) =>
  Math.max(y - lip(x), (Math.hypot(x / 0.3, (y + 0.03) / 0.15) - 1) * 0.15, 0.1 - z);
const tooth = ([x, y, z]) => {
  const down = lip(x) - y;
  return Math.max(-down, Math.abs(Math.abs(x) - 0.13) - 0.045 * (1 - down / 0.095), 0.1 - z);
};
const onEye = (radius, x, y) => (p) =>
  Math.max(Math.hypot(p[0] - x, p[1] - EYE[1] - y) - radius, EYE[2] - p[2]);
const eyeball = (p) => ball(p, EYE, 0.27);

function horns(p) {
  const m = mirror(p);
  let d = curve(
    m,
    [
      [0.3, 0.55, 0],
      [0.52, 0.8, 0],
      [0.4, 1.06, 0.04],
    ],
    0.11,
    0.022,
  );
  // Spikes down the back.
  for (const [y, size] of [
    [0.52, 0.13],
    [0.24, 0.16],
    [-0.06, 0.16],
    [-0.34, 0.12],
  ]) {
    const z = -0.5 * Math.sqrt(1 - (y / 0.74) ** 2);
    d = Math.min(d, rod(p, [0, y, z + 0.03], [0, y + 0.06, z - size], size * 0.5, 0.01));
  }
  return d;
}

const SPOTS = [
  [0.5, 0.42, -0.1, 0.1],
  [0.62, 0.12, -0.12, 0.07],
  [0.45, 0.25, -0.35, 0.12],
  [0.55, -0.2, -0.22, 0.11],
  [0.3, -0.05, -0.45, 0.08],
  [0.25, 0.5, -0.28, 0.07],
];
const spots = (p) => Math.min(...SPOTS.map(([x, y, z, r]) => ball(mirror(p), [x, y, z], r)));
const sign = (p) => board(p, SIGN.center, SIGN.half, 0.02);

const box = (x, y, z) => [
  [-x, y[0], z[0]],
  [x, y[1], z[1]],
];
const part = (name, shape, [low, high], cell, color, roughness) => ({
  name,
  mesh: surface(shape, low, high, cell),
  color,
  metallic: 0,
  roughness,
});

writeModel(
  'monster',
  [
    part('Skin', skin, box(1, [-1.12, 0.84], [-1.1, 0.9]), 0.027, [0.16, 0.055, 0.42], 0.42),
    part('Lid', lid, box(0.33, [0.38, 0.62], [0, 0.65]), 0.009, [0.16, 0.055, 0.42], 0.42),
    part(
      'Spots',
      paint(skin, spots, 0.014, 0.03),
      box(0.8, [-0.4, 0.65], [-0.62, 0.1]),
      0.01,
      [0.03, 0.3, 0.36],
      0.4,
    ),
    part('Horns', horns, box(0.6, [-0.45, 1.12], [-0.8, 0.2]), 0.019, [0.85, 0.62, 0.32], 0.35),
    part('Eye', eyeball, box(0.3, [0, 0.6], [0.03, 0.63]), 0.025, [0.9, 0.88, 0.82], 0.12),
    part(
      'Iris',
      paint(eyeball, onEye(0.145, 0, -0.02), 0.007, 0.018),
      box(0.18, [0.1, 0.46], [0.45, 0.64]),
      0.009,
      [0.75, 0.33, 0.01],
      0.12,
    ),
    part(
      'Pupil',
      paint(eyeball, onEye(0.08, 0, -0.02), 0.013, 0.016),
      box(0.11, [0.17, 0.39], [0.5, 0.64]),
      0.007,
      [0.004, 0.004, 0.006],
      0.1,
    ),
    part(
      'Glint',
      paint(eyeball, onEye(0.026, 0.05, 0.035), 0.017, 0.008),
      box(0.1, [0.28, 0.39], [0.5, 0.64]),
      0.004,
      [1, 1, 1],
      0.1,
    ),
    part(
      'Mouth',
      paint(skin, mouth, 0.012, 0.022),
      box(0.34, [-0.22, 0.06], [0.2, 0.62]),
      0.009,
      [0.05, 0.004, 0.02],
      0.3,
    ),
    part(
      'Teeth',
      paint(skin, tooth, 0.024, 0.012),
      box(0.22, [-0.16, 0.04], [0.3, 0.62]),
      0.007,
      [0.9, 0.85, 0.7],
      0.25,
    ),
    part('Sign', sign, box(0.55, [-0.62, -0.22], [0.62, 0.74]), 0.014, [0.72, 0.47, 0.22], 0.6),
    {
      name: 'Name',
      mesh: plate({
        width: 0.74,
        height: 0.21,
        x: 0,
        y: SIGN.center[1],
        z: SIGN.center[2] + SIGN.half[2] + 0.003,
      }),
      picture: 'blank',
      metallic: 0,
      roughness: 0.6,
      blend: true,
    },
  ],
  { blank },
);
