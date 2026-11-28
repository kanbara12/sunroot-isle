// Turns a chunk of voxels into two triangle meshes: opaque block faces with baked
// face shading, and cross-shaped plant quads. Faces touching a solid neighbour are
// dropped, so the island draws once instead of a million hidden squares.

import { BLOCKS, BLOCK, CHUNK_SIZE, WORLD_SIZE } from './config.js';
import { tileRect } from './textures.js';
import { hash2 } from './random.js';

const FACES = [
  {
    normal: [1, 0, 0],
    corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    uv: [[0, 1], [1, 1], [1, 0], [0, 0]],
    shade: 0.78,
  },
  {
    normal: [-1, 0, 0],
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    uv: [[0, 1], [1, 1], [1, 0], [0, 0]],
    shade: 0.68,
  },
  {
    normal: [0, 1, 0],
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 1.0,
  },
  {
    normal: [0, -1, 0],
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.5,
  },
  {
    normal: [0, 0, 1],
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    uv: [[0, 1], [1, 1], [1, 0], [0, 0]],
    shade: 0.86,
  },
  {
    normal: [0, 0, -1],
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    uv: [[0, 1], [1, 1], [1, 0], [0, 0]],
    shade: 0.62,
  },
];

function pushQuad(target, corners, uvs, shade, rect) {
  const base = target.positions.length / 3;
  for (let i = 0; i < 4; i += 1) {
    const c = corners[i];
    target.positions.push(c[0], c[1], c[2]);
    target.normals.push(...target.normal);
    target.colors.push(shade, shade, shade);
    const [su, sv] = uvs[i];
    target.uvs.push(
      rect.u0 + (rect.u1 - rect.u0) * su,
      rect.v0 + (rect.v1 - rect.v0) * sv,
    );
  }
  target.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function emptyTarget() {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [], normal: [0, 1, 0] };
}

export function buildChunk(world, chunkX, chunkZ) {
  const solid = emptyTarget();
  const plants = emptyTarget();
  const startX = chunkX * CHUNK_SIZE;
  const startZ = chunkZ * CHUNK_SIZE;
  const endX = Math.min(startX + CHUNK_SIZE, WORLD_SIZE.x);
  const endZ = Math.min(startZ + CHUNK_SIZE, WORLD_SIZE.z);

  for (let x = startX; x < endX; x += 1) {
    for (let z = startZ; z < endZ; z += 1) {
      for (let y = 0; y < WORLD_SIZE.y; y += 1) {
        const id = world.get(x, y, z);
        if (id === BLOCK.AIR) continue;
        const def = BLOCKS[id];
        if (!def) continue;
        const px = x - startX;
        const pz = z - startZ;

        if (def.plant) {
          if (y + def.height > WORLD_SIZE.y + 1) continue;
          const jitter = hash2(x * 7 + y * 3, z * 5 - y, 3) * 0.5;
          const sway = (hash2(x, z, 9) - 0.5) * 0.42;
          const h = def.height;
          const cx = px + 0.5;
          const cz = pz + 0.5;
          const half = 0.44 + jitter * 0.06;
          const rect = tileRect(def.tiles.side);
          // two crossed, double-sided planes
          for (let plane = 0; plane < 2; plane += 1) {
            const angle = (Math.PI / 2) * plane + Math.PI / 4 + sway;
            const dx = Math.cos(angle) * half;
            const dz = Math.sin(angle) * half;
            const corners = [
              [cx - dx, y, cz - dz],
              [cx + dx, y, cz + dz],
              [cx + dx, y + h, cz + dz],
              [cx - dx, y + h, cz - dz],
            ];
            const uvs = [[0, 1], [1, 1], [1, 0], [0, 0]];
            const base = plants.positions.length / 3;
            for (let i = 0; i < 4; i += 1) {
              const c = corners[i];
              plants.positions.push(c[0], c[1], c[2]);
              plants.normals.push(0, 1, 0);
              plants.colors.push(1, 1, 1);
              const [su, sv] = uvs[i];
              plants.uvs.push(
                rect.u0 + (rect.u1 - rect.u0) * su,
                rect.v0 + (rect.v1 - rect.v0) * sv,
              );
            }
            plants.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
            plants.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
          }
          continue;
        }

        for (const face of FACES) {
          const nx = x + face.normal[0];
          const ny = y + face.normal[1];
          const nz = z + face.normal[2];
          if (world.isSolid(nx, ny, nz)) continue;
          const normalTop = face.normal[1] > 0;
          const normalBottom = face.normal[1] < 0;
          const tile = normalTop ? def.tiles.top : normalBottom ? def.tiles.bottom : def.tiles.side;
          const rect = tileRect(tile);
          const corners = face.corners.map(([ox, oy, oz]) => [px + ox, y + oy, pz + oz]);
          solid.normal = face.normal;
          pushQuad(solid, corners, face.uv, face.shade, rect);
        }
      }
    }
  }

  return { solid, plants };
}

export function toGeometry(THREE, target) {
  if (target.indices.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(target.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(target.normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(target.uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(target.colors, 3));
  geometry.setIndex(new THREE.Uint32BufferAttribute(target.indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}
