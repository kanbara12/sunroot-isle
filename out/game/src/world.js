// The voxel grid: a 64 x 48 x 64 floating island, generated from smooth noise, with
// its own plants, ember veins and a ruined lookout. Every edit marks its chunk dirty.

import { WORLD_SIZE, CHUNK_SIZE, ISLAND_RADIUS, BLOCK, BLOCKS } from './config.js';
import { makeRng, fbm, smoothNoise, shuffle } from './random.js';

const SX = WORLD_SIZE.x;
const SY = WORLD_SIZE.y;
const SZ = WORLD_SIZE.z;

// Broad landmarks: two grassy hills and a low shoulder, so the isle has a skyline
// and somewhere to climb instead of reading as one flat plate.
const HILLS = [
  [20, 18, 12, 8.5],
  [50, 46, 11, 7.5],
  [10, 33, 8, 5],
];

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.blocks = new Uint8Array(SX * SY * SZ);
    this.plants = new Map();
    this.dirtyChunks = new Set();
    this.columnCount = 0;
  }

  index(x, y, z) {
    return x + z * SX + y * SX * SZ;
  }

  inBounds(x, y, z) {
    return x >= 0 && x < SX && y >= 0 && y < SY && z >= 0 && z < SZ;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return BLOCK.AIR;
    return this.blocks[this.index(x, y, z)];
  }

  set(x, y, z, id) {
    if (!this.inBounds(x, y, z)) return false;
    const at = this.index(x, y, z);
    if (this.blocks[at] === id) return false;
    this.blocks[at] = id;
    this.markDirty(x, z);
    return true;
  }

  markDirty(x, z) {
    this.dirtyChunks.add(`${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`);
  }

  takeDirtyChunks() {
    const out = [...this.dirtyChunks];
    this.dirtyChunks.clear();
    return out;
  }

  isSolid(x, y, z) {
    const b = BLOCKS[this.get(x, y, z)];
    return Boolean(b && b.solid);
  }

  isPlant(x, y, z) {
    const b = BLOCKS[this.get(x, y, z)];
    return Boolean(b && b.plant);
  }

  isOpaque(x, y, z) {
    return this.isSolid(x, y, z);
  }

  canRoot(x, y, z) {
    const below = this.get(x, y - 1, z);
    return (below === BLOCK.TURF || below === BLOCK.SOIL) && this.get(x, y, z) === BLOCK.AIR;
  }

  topY(x, z) {
    for (let y = SY - 1; y >= 0; y -= 1) {
      if (this.isSolid(x, y, z)) return y;
    }
    return -1;
  }

  outsideSurface(x, z) {
    const top = this.topY(x, z);
    if (top < 0) return SY - 1;
    return Math.min(SY - 1, top + 1);
  }

  plantKey(x, y, z) {
    return `${x},${y},${z}`;
  }

  addPlant(x, y, z, stage, plantedAt = 0) {
    this.plants.set(this.plantKey(x, y, z), { x, y, z, stage, plantedAt, nextAt: 0 });
  }

  livingColumns() {
    let count = 0;
    for (let x = 0; x < SX; x += 1) {
      for (let z = 0; z < SZ; z += 1) {
        for (let y = 0; y < SY; y += 1) {
          if (this.get(x, y, z) === BLOCK.TURF) {
            count += 1;
            break;
          }
        }
      }
    }
    return count;
  }

  generate(seed = this.seed) {
    this.seed = seed;
    this.blocks.fill(BLOCK.AIR);
    this.plants.clear();
    this.dirtyChunks.clear();
    const rng = makeRng(seed);
    const cx = (SX - 1) / 2;
    const cz = (SZ - 1) / 2;
    const heightMap = new Int16Array(SX * SZ).fill(-1);

    for (let x = 0; x < SX; x += 1) {
      for (let z = 0; z < SZ; z += 1) {
        const dx = x - cx;
        const dz = z - cz;
        const dist = Math.hypot(dx, dz);
        const angle = Math.atan2(dz, dx);
        const wobble = (smoothNoise(Math.cos(angle) * 2.2 + 7, Math.sin(angle) * 2.2 + 7, seed + 3) - 0.5) * 5;
        const edge = ISLAND_RADIUS + 2.5 + wobble;
        if (dist > edge) continue;

        const broad = fbm(x * 0.035, z * 0.035, seed, 3);
        const detail = fbm(x * 0.12, z * 0.12, seed + 11, 2);
        let height = 20 + (broad - 0.45) * 12 + (detail - 0.5) * 1.8;

        // A basalt ridge to the north-east, and a low meadow to the south-east.
        const ridge = Math.hypot(x - 16, z - 46) / 10;
        if (ridge < 1) height += Math.pow(1 - ridge, 1.6) * 10;
        for (const [hx, hz, hr, hh] of HILLS) {
          const bump = Math.hypot(x - hx, z - hz) / hr;
          if (bump < 1) height += Math.pow(1 - bump, 1.5) * hh;
        }
        const meadow = Math.hypot(x - 46, z - 18) / 12;
        if (meadow < 1) height -= (1 - meadow) * 2.6;

        // The outermost two cells dip toward the void so the rim reads as a cliff.
        const rimFall = Math.max(0, (dist - (edge - 5)) / 5);
        height -= rimFall * 2.6;

        const top = Math.max(10, Math.min(SY - 8, Math.round(height)));
        heightMap[x + z * SX] = top;

        const thickness = 5 + Math.pow(Math.max(0, 1 - dist / edge), 1.25) * 15;
        const bottom = Math.max(1, Math.round(top - thickness));
        const rocky = ridge < 0.85;

        for (let y = bottom; y <= top; y += 1) {
          let id = BLOCK.STONE;
          if (y === top) id = rocky ? BLOCK.STONE : BLOCK.TURF;
          else if (y >= top - 3 && !rocky) id = BLOCK.SOIL;
          else if (y <= bottom + 1) id = BLOCK.DEEPSTONE;
          if (y < bottom + 1 && y > top - 2) id = BLOCK.STONE;
          this.blocks[this.index(x, y, z)] = id;
        }
      }
    }

    this.rockySteps(heightMap);
    this.levelMeadow(31, 41, 7, 22, heightMap);
    this.sowGrove(rng, heightMap);
    this.veinEmbers(rng, heightMap);
    this.raiseLookout(heightMap);
    this.scatterTufts(rng, heightMap);
    this.plantStarterSeeds(rng, heightMap);
    for (let x = 0; x < SX; x += 1) {
      for (let z = 0; z < SZ; z += 1) this.markDirty(x, z);
    }
    this.columnCount = this.livingColumns();
    return this;
  }

  // Terraces sharper than a single step get bare basalt on their lip, and the
  // high hill wears a stone cap: the isle reads as rock with soil on it, not cake.
  rockySteps(heightMap) {
    for (let x = 1; x < SX - 1; x += 1) {
      for (let z = 1; z < SZ - 1; z += 1) {
        const top = heightMap[x + z * SX];
        if (top < 0) continue;
        const drop = Math.max(
          Math.abs(top - heightMap[(x + 1) + z * SX]),
          Math.abs(top - heightMap[(x - 1) + z * SX]),
          Math.abs(top - heightMap[x + (z + 1) * SX]),
          Math.abs(top - heightMap[x + (z - 1) * SX]),
        );
        if (drop >= 3 || top > 27) {
          this.blocks[this.index(x, top, z)] = BLOCK.STONE;
          if (top > 27) this.blocks[this.index(x, top - 1, z)] = BLOCK.STONE;
        }
      }
    }
  }

  // Flatten a patch of the isle to one height. Used for the spawn meadow and by
  // the screenshot scenes to clear a readable garden shelf.
  flatten(cx, cz, radius, height, heightMap = null) {
    for (let x = cx - radius; x <= cx + radius; x += 1) {
      for (let z = cz - radius; z <= cz + radius; z += 1) {
        if (Math.hypot(x - cx, z - cz) > radius) continue;
        if (x < 0 || x >= SX || z < 0 || z >= SZ) continue;
        if (heightMap) heightMap[x + z * SX] = height;
        for (let y = 2; y <= height; y += 1) {
          this.blocks[this.index(x, y, z)] = BLOCK.STONE;
          if (y === height) this.blocks[this.index(x, y, z)] = BLOCK.TURF;
          else if (y >= height - 3) this.blocks[this.index(x, y, z)] = BLOCK.SOIL;
          else if (y <= 4) this.blocks[this.index(x, y, z)] = BLOCK.DEEPSTONE;
        }
        for (let y = height + 1; y < height + 10; y += 1) {
          this.blocks[this.index(x, y, z)] = BLOCK.AIR;
        }
      }
    }
  }

  // A deliberately calm clearing for the player to wake up in, where the first
  // garden and the first build always read clearly.
  levelMeadow(cx, cz, radius, height, heightMap) {
    this.flatten(cx, cz, radius, height);
    for (let x = cx - radius; x <= cx + radius; x += 1) {
      for (let z = cz - radius; z <= cz + radius; z += 1) {
        if (Math.hypot(x - cx, z - cz) > radius) continue;
        if (x < 0 || x >= SX || z < 0 || z >= SZ) continue;
        heightMap[x + z * SX] = height;
      }
    }
  }

  sowGrove(rng, heightMap) {
    // A grove of sunroots already in bloom: the first place worth walking to.
    const gx = 45;
    const gz = 14;
    let placed = 0;
    for (let attempt = 0; attempt < 90 && placed < 11; attempt += 1) {
      const x = gx + Math.floor((rng() - 0.5) * 15);
      const z = gz + Math.floor((rng() - 0.5) * 15);
      if (x < 1 || x >= SX - 1 || z < 1 || z >= SZ - 1) continue;
      const top = heightMap[x + z * SX];
      if (top < 0) continue;
      if (this.get(x, top, z) !== BLOCK.TURF) continue;
      if (this.get(x, top + 1, z) !== BLOCK.AIR) continue;
      const stage = placed < 5 ? 2 : 1;
      if (stage === 2) {
        this.blocks[this.index(x, top + 1, z)] = BLOCK.STALK;
        this.blocks[this.index(x, top + 2, z)] = BLOCK.BLOOM;
        this.addPlant(x, top + 1, z, 2, 0);
      } else {
        this.blocks[this.index(x, top + 1, z)] = BLOCK.STALK;
        this.addPlant(x, top + 1, z, 1, 0);
      }
      placed += 1;
    }
  }

  veinEmbers(rng, heightMap) {
    let placed = 0;
    for (let attempt = 0; attempt < 400 && placed < 22; attempt += 1) {
      const x = 8 + Math.floor(rng() * (SX - 16));
      const z = 8 + Math.floor(rng() * (SZ - 16));
      const top = heightMap[x + z * SX];
      if (top < 0) continue;
      const depth = 3 + Math.floor(rng() * 6);
      const y = top - depth;
      if (y < 3) continue;
      if (this.get(x, y, z) !== BLOCK.STONE) continue;
      const size = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < size; i += 1) {
        const ox = x + Math.floor(rng() * 3) - 1;
        const oy = y + Math.floor(rng() * 3) - 1;
        const oz = z + Math.floor(rng() * 3) - 1;
        if (this.get(ox, oy, oz) === BLOCK.STONE) this.blocks[this.index(ox, oy, oz)] = BLOCK.EMBER;
      }
      placed += 1;
    }
  }

  raiseLookout(heightMap) {
    // A weathered ring of pillars on the ridge: something to climb and build around.
    const px = 16;
    const pz = 46;
    for (let side = 0; side < 5; side += 1) {
      const angle = (side / 5) * Math.PI * 2;
      const x = px + Math.round(Math.cos(angle) * 5);
      const z = pz + Math.round(Math.sin(angle) * 5);
      const top = heightMap[x + z * SX];
      if (top < 0) continue;
      const tall = 3 + (side % 3);
      for (let y = 1; y <= tall; y += 1) {
        if (top + y < SY) this.blocks[this.index(x, top + y, z)] = BLOCK.STONE;
      }
      if (side === 0 && top + tall + 1 < SY) this.blocks[this.index(x, top + tall + 1, z)] = BLOCK.EMBER;
    }
  }

  scatterTufts(rng, heightMap) {
    let placed = 0;
    for (let attempt = 0; attempt < 2600 && placed < 380; attempt += 1) {
      const x = 2 + Math.floor(rng() * (SX - 4));
      const z = 2 + Math.floor(rng() * (SZ - 4));
      const top = heightMap[x + z * SX];
      if (top < 0) continue;
      if (this.get(x, top, z) !== BLOCK.TURF) continue;
      if (this.get(x, top + 1, z) !== BLOCK.AIR) continue;
      this.blocks[this.index(x, top + 1, z)] = BLOCK.TUFT;
      placed += 1;
    }
  }

  plantStarterSeeds(rng, heightMap) {
    // A handful of sewn seeds near the spawn, at mixed stages, so growth meets you at once.
    const spots = shuffle(rng, [
      [31, 36], [33, 37], [29, 37], [35, 34], [30, 33], [34, 30],
      [27, 31], [37, 31], [32, 28], [28, 35],
    ]);
    let placed = 0;
    for (const [x, z] of spots) {
      if (placed >= 7) break;
      const top = heightMap[x + z * SX];
      if (top < 0) continue;
      if (this.get(x, top, z) !== BLOCK.TURF || this.get(x, top + 1, z) !== BLOCK.AIR) continue;
      const stage = placed % 3;
      if (stage === 0) {
        this.blocks[this.index(x, top + 1, z)] = BLOCK.SEEDLING;
        this.addPlant(x, top + 1, z, 0, 0);
      } else if (stage === 1) {
        this.blocks[this.index(x, top + 1, z)] = BLOCK.STALK;
        this.addPlant(x, top + 1, z, 1, 0);
      } else {
        this.blocks[this.index(x, top + 1, z)] = BLOCK.STALK;
        this.blocks[this.index(x, top + 2, z)] = BLOCK.BLOOM;
        this.addPlant(x, top + 1, z, 2, 0);
      }
      placed += 1;
    }
  }

  rimColumns() {
    // Every column that still holds ground and touches open air at its shoulder.
    const rim = [];
    for (let x = 0; x < SX; x += 1) {
      for (let z = 0; z < SZ; z += 1) {
        const top = this.topY(x, z);
        if (top < 0) continue;
        const out =
          this.topY(x + 1, z) <= top - 1 ||
          this.topY(x - 1, z) <= top - 1 ||
          this.topY(x, z + 1) <= top - 1 ||
          this.topY(x, z - 1) <= top - 1;
        if (out) rim.push({ x, z, top });
      }
    }
    return rim;
  }

  // Remove the shoulder of the island for one collapse wave and return what fell.
  crumbleRing(rng, budget = 300) {
    const rim = shuffle(rng, this.rimColumns());
    const removed = [];
    let spent = 0;
    for (const col of rim) {
      if (spent >= budget) break;
      const { x, z } = col;
      let top = this.topY(x, z);
      if (top < 0) continue;
      const depth = 3 + (rng() < 0.4 ? 1 : 0);
      for (let i = 0; i < depth; i += 1) {
        const y = top - i;
        const id = this.get(x, y, z);
        if (!BLOCKS[id] || !BLOCKS[id].solid) continue;
        this.set(x, y, z, BLOCK.AIR);
        removed.push({ x, y, z, id });
        spent += 1;
        // Plants above a removed block go with it.
        for (let up = 1; up < 4; up += 1) {
          if (this.isPlant(x, y + up, z)) {
            const plantId = this.get(x, y + up, z);
            this.set(x, y + up, z, BLOCK.AIR);
            removed.push({ x, y: y + up, z, id: plantId });
            this.plants.delete(this.plantKey(x, y + up, z));
          }
        }
      }
    }
    return removed;
  }
}

export { SX as WORLD_X, SY as WORLD_Y, SZ as WORLD_Z };
