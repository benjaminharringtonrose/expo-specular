// Writes a model as .glb for Android and .usdz for iOS, from the same shapes and pictures.
// Needs a Mac, for `usdzip`.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const out = fileURLToPath(new URL('../../example/assets/', import.meta.url));

/** For parts that show a label. It has to exist, so the material supports a picture. */
export const blank = await sharp({
  create: { width: 4, height: 4, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } },
})
  .png()
  .toBuffer();

/** A flat rectangle that faces the front, for a label. */
export function plate({ width, height, x, y, z }) {
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  return {
    positions: corners.map(([a, b]) => [x + (a * width) / 2, y + (b * height) / 2, z]),
    normals: corners.map(() => [0, 0, 1]),
    uvs: corners.map(([a, b]) => [(1 + a) / 2, (1 - b) / 2]),
    indices: [0, 1, 2, 0, 2, 3],
  };
}

// ---- GLB

function glb(parts, pictures) {
  const chunks = [];
  let length = 0;
  const json = {
    asset: { version: '2.0', generator: 'expo-specular' },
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
    if (mesh.positions.length > 65535) throw new Error(`${name} has too many points.`);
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
            ...(mesh.uvs && { TEXCOORD_0: addAccessor(mesh.uvs, 'VEC2') }),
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

function usda(parts) {
  const tuple = (row) => `(${row.map((v) => Number(v.toFixed(7))).join(', ')})`;
  const list = (rows) => `[${rows.map(tuple).join(', ')}]`;
  const shape = ({ name, mesh }) => `
    def Mesh "${name}" (prepend apiSchemas = ["MaterialBindingAPI"])
    {
        uniform token subdivisionScheme = "none"
        rel material:binding = </Model/Materials/${name}>
        int[] faceVertexCounts = [${Array(mesh.indices.length / 3)
          .fill(3)
          .join(', ')}]
        int[] faceVertexIndices = [${mesh.indices.join(', ')}]
        point3f[] points = ${list(mesh.positions)}
        normal3f[] normals = ${list(mesh.normals)} (interpolation = "vertex")
        ${mesh.uvs ? `texCoord2f[] primvars:st = ${list(mesh.uvs.map(([s, t]) => [s, 1 - t]))} (interpolation = "vertex")` : ''}
    }`;
  const material = ({ name, picture, color, metallic, roughness, blend }) => {
    const path = `/Model/Materials/${name}`;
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
    defaultPrim = "Model"
    metersPerUnit = 1
    upAxis = "Y"
)
def Xform "Model"
{${parts.map(shape).join('')}
    def Scope "Materials"
    {${parts.map(material).join('')}
    }
}
`;
}

export function writeModel(file, parts, pictures = {}) {
  writeFileSync(`${out}${file}.glb`, glb(parts, pictures));
  const folder = mkdtempSync(join(tmpdir(), 'model-'));
  try {
    writeFileSync(join(folder, 'model.usda'), usda(parts));
    for (const [name, data] of Object.entries(pictures))
      writeFileSync(join(folder, `${name}.png`), data);
    rmSync(`${out}${file}.usdz`, { force: true });
    execFileSync('usdzip', [`${out}${file}.usdz`, '--arkitAsset', 'model.usda'], { cwd: folder });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
