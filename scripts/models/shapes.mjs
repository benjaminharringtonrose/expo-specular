// Shapes that more than one model uses.

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const minus = (a, b) => a.map((v, k) => v - b[k]);
export function unit(v) {
  const length = Math.hypot(...v) || 1;
  return v.map((x) => x / length);
}

/** One mesh out of many. They all need `uvs`, or none of them. */
export function join(meshes) {
  const all = { positions: [], normals: [], indices: [] };
  if (meshes[0].uvs) all.uvs = [];
  for (const mesh of meshes) {
    const first = all.positions.length;
    for (const position of mesh.positions) all.positions.push(position);
    for (const normal of mesh.normals) all.normals.push(normal);
    if (all.uvs) for (const uv of mesh.uvs) all.uvs.push(uv);
    for (const index of mesh.indices) all.indices.push(index + first);
  }
  return all;
}

/**
 * Turns lines around the z axis, like clay on a wheel. A line is a list of `[radius, z]`. It runs from
 * the back to the front on the outside, and from the edge to the middle on the front. Every line is
 * smooth, and there is a sharp edge where the next one starts. `wave` makes the radius depend on the
 * angle.
 */
export function lathe(lines, { steps = 96, wave = () => 1 } = {}) {
  return join(
    lines.map((line) => {
      const mesh = { positions: [], normals: [], indices: [] };
      const at = (i, angle) => {
        const radius = line[i][0] * wave(angle);
        return [radius * Math.cos(angle), radius * Math.sin(angle), line[i][1]];
      };
      for (let i = 0; i < line.length; i++) {
        for (let step = 0; step <= steps; step++) {
          const angle = (step / steps) * 2 * Math.PI;
          const along = minus(
            at(Math.min(i + 1, line.length - 1), angle),
            at(Math.max(i - 1, 0), angle),
          );
          // Next to the middle, where every angle is the same point.
          const from = line[i][0] > 0 ? i : Math.min(i + 1, line.length - 1);
          const wide = line[from][0] > 0 ? from : Math.max(i - 1, 0);
          const around = minus(at(wide, angle + 0.001), at(wide, angle - 0.001));
          mesh.positions.push(at(i, angle));
          mesh.normals.push(unit(cross(around, along)));
          if (i === line.length - 1 || step === steps) continue;
          const a = i * (steps + 1) + step;
          const b = a + steps + 1;
          mesh.indices.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
      return mesh;
    }),
  );
}

/** The same shape on the other side: turned half a turn around the y axis. */
export const turned = (mesh) => ({
  ...mesh,
  positions: mesh.positions.map(([x, y, z]) => [-x, y, -z]),
  normals: mesh.normals.map(([x, y, z]) => [-x, y, -z]),
});
