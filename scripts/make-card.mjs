// Builds the example's bank card: card.glb for Android and card.usdz for iOS, from the same shape
// and pictures. Needs a Mac, for `usdzip`. Run it with `npm run card` and commit the results.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const out = fileURLToPath(new URL('../example/assets/', import.meta.url));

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
const NAME = { width: 0.052, height: 0.0062, x: -0.0103, y: -0.0192 };
const rectangle = ({ width: w, height: h }) => [
  { x: w / 2, y: h / 2 },
  { x: -w / 2, y: h / 2 },
  { x: -w / 2, y: -h / 2 },
  { x: w / 2, y: -h / 2 },
];
const lift = 0.00004;

// ---- Pictures

const px = 2048;
const py = Math.round((px * H) / W);
const u = px / 85.6; // One millimeter.
const front = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${py}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3b2a8c"/><stop offset=".5" stop-color="#1f4fa8"/><stop offset="1" stop-color="#0f8f94"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <g fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="${0.25 * u}">
    ${Array.from({ length: 16 }, (_, i) => `<circle cx="${74 * u}" cy="${46 * u}" r="${(8 + i * 5) * u}"/>`).join('')}
  </g>
  <text x="${7 * u}" y="${11.5 * u}" font-family="Helvetica Neue, Helvetica, Arial" font-weight="600" font-size="${6 * u}" fill="#fff">specular</text>
  <g fill="none" stroke="#fff" stroke-width="${0.55 * u}" stroke-linecap="round">
    ${[1.6, 3, 4.4].map((r) => `<path d="M ${(26 + r * 0.72) * u} ${(22.5 - r * 0.72) * u} A ${r * u} ${r * u} 0 0 1 ${(26 + r * 0.72) * u} ${(22.5 + r * 0.72) * u}"/>`).join('')}
  </g>
  <text x="${7 * u}" y="${37 * u}" font-family="Menlo, monospace" font-size="${4.6 * u}" fill="#fff" fill-opacity=".92">•••• •••• •••• 4242</text>
  <text x="${78.6 * u}" y="${47.6 * u}" text-anchor="end" font-family="Helvetica Neue, Helvetica, Arial" font-weight="500" font-size="${4 * u}" fill="#fff">debit</text>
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
  front: await png(front, 2048),
  back: await png(back, 1024),
  chip: await png(chip, 256),
  // Replaced by the name when the app runs. It has to exist, so the material supports a picture.
  name: await sharp({
    create: { width: 4, height: 4, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } },
  })
    .png()
    .toBuffer(),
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
    name: 'NameSurface',
    mesh: face(rectangle(NAME), D / 2 + lift, 1, NAME.width, NAME.height, NAME.x, NAME.y),
    picture: 'name',
    metallic: 0,
    roughness: 0.4,
    blend: true,
  },
];

// ---- GLB

function glb() {
  const chunks = [];
  let length = 0;
  const json = {
    asset: { version: '2.0', generator: 'expo-specular make-card' },
    scene: 0,
    scenes: [{ nodes: parts.map((_, i) => i) }],
    nodes: parts.map((part, i) => ({ name: part.name, mesh: i })),
    meshes: [],
    materials: [],
    textures: [],
    images: [],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    accessors: [],
    bufferViews: [],
    buffers: [],
  };
  const addView = (data, target) => {
    const padded = Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4)]);
    json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: data.length, target });
    chunks.push(padded);
    length += padded.length;
    return json.bufferViews.length - 1;
  };
  const addAccessor = (rows, type) => {
    const isIndex = type === 'SCALAR';
    const values = rows.flat();
    const array = isIndex ? Uint16Array.from(values) : Float32Array.from(values);
    const accessor = {
      bufferView: addView(Buffer.from(array.buffer), isIndex ? 34963 : 34962),
      componentType: isIndex ? 5123 : 5126,
      count: rows.length,
      type,
    };
    if (type === 'VEC3') {
      accessor.min = [0, 1, 2].map((i) => Math.min(...rows.map((r) => Math.fround(r[i]))));
      accessor.max = [0, 1, 2].map((i) => Math.max(...rows.map((r) => Math.fround(r[i]))));
    }
    return json.accessors.push(accessor) - 1;
  };
  for (const { name, mesh, picture, color, metallic, roughness, blend } of parts) {
    const pbr = { metallicFactor: metallic, roughnessFactor: roughness };
    if (color) pbr.baseColorFactor = [...color, 1];
    if (picture) {
      const image = { mimeType: 'image/png', bufferView: addView(pictures[picture]) };
      json.images.push(image);
      json.textures.push({ source: json.images.length - 1, sampler: 0 });
      pbr.baseColorTexture = { index: json.textures.length - 1 };
    }
    json.materials.push({ name, pbrMetallicRoughness: pbr, ...(blend && { alphaMode: 'BLEND' }) });
    json.meshes.push({
      name,
      primitives: [
        {
          attributes: {
            POSITION: addAccessor(mesh.positions, 'VEC3'),
            NORMAL: addAccessor(mesh.normals, 'VEC3'),
            TEXCOORD_0: addAccessor(mesh.uvs, 'VEC2'),
          },
          indices: addAccessor(mesh.indices, 'SCALAR'),
          material: json.materials.length - 1,
        },
      ],
    });
  }
  json.buffers.push({ byteLength: length });
  const text = Buffer.from(JSON.stringify(json));
  const head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const chunk = (data, type) => {
    const header = Buffer.alloc(8);
    header.writeUInt32LE(data.length, 0);
    header.write(type, 4, 'latin1');
    return Buffer.concat([header, data]);
  };
  const body = Buffer.concat([chunk(head, 'JSON'), chunk(Buffer.concat(chunks), 'BIN\0')]);
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 'latin1');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + body.length, 8);
  return Buffer.concat([header, body]);
}

// ---- USDZ

function usda() {
  const tuple = (row) => `(${row.map((v) => Number(v.toFixed(7))).join(', ')})`;
  const list = (rows) => `[${rows.map(tuple).join(', ')}]`;
  const shape = ({ name, mesh }) => `
    def Mesh "${name}" (prepend apiSchemas = ["MaterialBindingAPI"])
    {
        uniform token subdivisionScheme = "none"
        rel material:binding = </Card/Materials/${name}>
        int[] faceVertexCounts = [${Array(mesh.indices.length / 3)
          .fill(3)
          .join(', ')}]
        int[] faceVertexIndices = [${mesh.indices.join(', ')}]
        point3f[] points = ${list(mesh.positions)}
        normal3f[] normals = ${list(mesh.normals)} (interpolation = "vertex")
        texCoord2f[] primvars:st = ${list(mesh.uvs.map(([s, t]) => [s, 1 - t]))} (interpolation = "vertex")
    }`;
  const material = ({ name, picture, color, metallic, roughness, blend }) => {
    const path = `/Card/Materials/${name}`;
    return `
        def Material "${name}"
        {
            token outputs:surface.connect = <${path}/Surface.outputs:surface>
            def Shader "Surface"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor${picture ? `.connect = <${path}/Picture.outputs:rgb>` : ` = ${tuple(color)}`}
                float inputs:metallic = ${metallic}
                float inputs:roughness = ${roughness}
                ${blend ? `float inputs:opacity.connect = <${path}/Picture.outputs:a>` : ''}
                token outputs:surface
            }${
              picture
                ? `
            def Shader "Coordinates"
            {
                uniform token info:id = "UsdPrimvarReader_float2"
                string inputs:varname = "st"
                float2 outputs:result
            }
            def Shader "Picture"
            {
                uniform token info:id = "UsdUVTexture"
                asset inputs:file = @${picture}.png@
                float2 inputs:st.connect = <${path}/Coordinates.outputs:result>
                token inputs:sourceColorSpace = "sRGB"
                token inputs:wrapS = "clamp"
                token inputs:wrapT = "clamp"
                float3 outputs:rgb
                float outputs:a
            }`
                : ''
            }
        }`;
  };
  return `#usda 1.0
(
    defaultPrim = "Card"
    metersPerUnit = 1
    upAxis = "Y"
)
def Xform "Card"
{${parts.map(shape).join('')}
    def Scope "Materials"
    {${parts.map(material).join('')}
    }
}
`;
}

writeFileSync(`${out}card.glb`, glb());
const folder = mkdtempSync(join(tmpdir(), 'card-'));
try {
  writeFileSync(join(folder, 'card.usda'), usda());
  for (const [name, data] of Object.entries(pictures))
    writeFileSync(join(folder, `${name}.png`), data);
  rmSync(`${out}card.usdz`, { force: true });
  execFileSync('usdzip', [`${out}card.usdz`, '--arkitAsset', 'card.usda'], { cwd: folder });
} finally {
  rmSync(folder, { recursive: true, force: true });
}
