// The nucleus of a calcium atom: 20 protons and 20 neutrons, packed together.
import { writeModel } from './write.mjs';

const COUNT = 40;
const length = (v) => Math.hypot(...v);

/** Pulls every ball to the middle and pushes them apart until they rest against each other. */
function pack() {
  // Spread over a ball by the golden angle, so the result is the same every time.
  const balls = Array.from({ length: COUNT }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / COUNT;
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const ring = Math.sqrt(1 - y * y);
    const far = 3 + 2 * ((i * 0.618) % 1);
    return [Math.cos(angle) * ring * far, y * far, Math.sin(angle) * ring * far];
  });
  for (let round = 0; round < 3000; round++) {
    for (const ball of balls) for (const k of [0, 1, 2]) ball[k] *= 0.995;
    for (let i = 0; i < COUNT; i++) {
      for (let j = 0; j < i; j++) {
        const apart = balls[i].map((v, k) => v - balls[j][k]);
        const distance = length(apart);
        // A little closer than touching, so no light shines through.
        const push = (1.86 - distance) / 2 / distance;
        if (push <= 0) continue;
        for (const k of [0, 1, 2]) {
          balls[i][k] += apart[k] * push;
          balls[j][k] -= apart[k] * push;
        }
      }
    }
  }
  return balls;
}

/** Gives every ball the kind that fewer of its neighbors have, so the colors mix. */
function mix(balls) {
  const kinds = balls.map((_, i) => i % 2);
  const same = (i) =>
    balls.filter(
      (b, j) => j !== i && kinds[j] === kinds[i] && length(b.map((v, k) => v - balls[i][k])) < 2.3,
    ).length;
  for (let round = 0; round < 20; round++) {
    for (let i = 0; i < COUNT; i++) {
      for (let j = 0; j < i; j++) {
        if (kinds[i] === kinds[j]) continue;
        const before = same(i) + same(j);
        [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
        if (same(i) + same(j) >= before) [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
      }
    }
  }
  return kinds;
}

function spheres(centers, around = 32, rows = 20) {
  const mesh = { positions: [], normals: [], indices: [] };
  for (const center of centers) {
    const first = mesh.positions.length;
    for (let row = 0; row <= rows; row++) {
      for (let i = 0; i <= around; i++) {
        const down = (row / rows) * Math.PI;
        const turn = (i / around) * 2 * Math.PI;
        const normal = [
          Math.sin(down) * Math.sin(turn),
          Math.cos(down),
          Math.sin(down) * Math.cos(turn),
        ];
        mesh.normals.push(normal);
        mesh.positions.push(normal.map((v, k) => v + center[k]));
        if (row === rows || i === around) continue;
        const a = first + row * (around + 1) + i;
        const b = a + around + 1;
        if (row > 0) mesh.indices.push(a, b, a + 1);
        if (row < rows - 1) mesh.indices.push(a + 1, b, b + 1);
      }
    }
  }
  return mesh;
}

const balls = pack();
const kinds = mix(balls);
const of = (kind) => spheres(balls.filter((_, i) => kinds[i] === kind));
writeModel('nucleus', [
  { name: 'Protons', mesh: of(0), color: [0.75, 0.045, 0.04], metallic: 0, roughness: 0.28 },
  { name: 'Neutrons', mesh: of(1), color: [0.13, 0.22, 0.42], metallic: 0, roughness: 0.28 },
]);
