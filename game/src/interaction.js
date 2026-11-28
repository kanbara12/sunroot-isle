// Looking, mining, planting and building. A voxel walk along the view ray picks
// the block under the crosshair; the hotbar decides what a right click puts down.

import { BLOCK, BLOCKS, GAME } from './config.js';

const DEBRIS_COLOR = {
  [BLOCK.TURF]: 0x6cbf70,
  [BLOCK.SOIL]: 0x84543a,
  [BLOCK.STONE]: 0x73869a,
  [BLOCK.EMBER]: 0xffb058,
  [BLOCK.PLANK]: 0xb5865a,
  [BLOCK.DEEPSTONE]: 0x44526a,
  [BLOCK.SEEDLING]: 0x8fdc8c,
  [BLOCK.STALK]: 0x5da869,
  [BLOCK.BLOOM]: 0xffb15e,
  [BLOCK.TUFT]: 0x7cc77a,
};

export function raycastVoxel(world, origin, direction, maxDistance = GAME.reach) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = Math.sign(direction.x);
  const stepY = Math.sign(direction.y);
  const stepZ = Math.sign(direction.z);
  const tDeltaX = direction.x === 0 ? Infinity : Math.abs(1 / direction.x);
  const tDeltaY = direction.y === 0 ? Infinity : Math.abs(1 / direction.y);
  const tDeltaZ = direction.z === 0 ? Infinity : Math.abs(1 / direction.z);
  let tMaxX = direction.x === 0 ? Infinity : ((stepX > 0 ? x + 1 - origin.x : x - origin.x) / direction.x);
  let tMaxY = direction.y === 0 ? Infinity : ((stepY > 0 ? y + 1 - origin.y : y - origin.y) / direction.y);
  let tMaxZ = direction.z === 0 ? Infinity : ((stepZ > 0 ? z + 1 - origin.z : z - origin.z) / direction.z);
  let normal = { x: 0, y: 1, z: 0 };
  let distance = 0;

  for (let guard = 0; guard < 256; guard += 1) {
    if (world.isSolid(x, y, z) || world.isPlant(x, y, z)) {
      return { x, y, z, normal, distance };
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      distance = tMaxX;
      tMaxX += tDeltaX;
      normal = { x: -stepX, y: 0, z: 0 };
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      distance = tMaxY;
      tMaxY += tDeltaY;
      normal = { x: 0, y: -stepY, z: 0 };
    } else {
      z += stepZ;
      distance = tMaxZ;
      tMaxZ += tDeltaZ;
      normal = { x: 0, y: 0, z: -stepZ };
    }
    if (distance > maxDistance) return null;
  }
  return null;
}

export class Interaction {
  constructor(world, terrain, garden, effects, audio, inventory, player) {
    this.world = world;
    this.terrain = terrain;
    this.garden = garden;
    this.effects = effects;
    this.audio = audio;
    this.inventory = inventory;
    this.player = player;
    this.cooldown = 0;
    this.target = null;
    this.onHarvest = null;
    this.onMine = null;
  }

  aim() {
    const eye = this.player.eye();
    const direction = this.player.lookDirection();
    this.target = raycastVoxel(this.world, eye, direction);
    this.terrain.setHighlight(this.target);
    return this.target;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
  }

  mine() {
    if (this.cooldown > 0) return;
    const target = this.target;
    if (!target) return;
    this.cooldown = GAME.breakCooldown;
    const id = this.world.get(target.x, target.y, target.z);
    if (!id) return;
    const center = { x: target.x + 0.5, y: target.y + 0.5, z: target.z + 0.5 };

    if (BLOCKS[id]?.plant) {
      if (id === BLOCK.TUFT) {
        this.world.set(target.x, target.y, target.z, BLOCK.AIR);
        this.effects.burst(center, DEBRIS_COLOR[id], 5, 0.25, 1.2);
        this.audio.dig();
        return;
      }
      if (id === BLOCK.BLOOM) {
        const plant = this.garden.findPlantAt(target.x, target.y, target.z);
        const reward = this.garden.harvest(plant);
        if (reward) {
          this.effects.burst(center, DEBRIS_COLOR[id], 8, 0.3, 1.4);
          this.onHarvest?.(reward);
        }
        return;
      }
      this.effects.burst(center, DEBRIS_COLOR[id], 6, 0.25, 1.2);
      this.garden.clearAt(target.x, target.y, target.z);
      this.audio.dig();
      return;
    }

    if (id === BLOCK.EMBER) {
      this.inventory.addSeeds(3);
      this.audio.ember();
    } else if (id === BLOCK.DEEPSTONE) {
      this.inventory.addBlock(BLOCK.STONE, 1);
      this.audio.dig();
    } else {
      this.inventory.addBlock(id, 1);
      this.audio.dig();
    }
    this.world.set(target.x, target.y, target.z, BLOCK.AIR);
    this.effects.burst(center, DEBRIS_COLOR[id] ?? 0xffffff, 10, 0.4, 2.1);
    this.onMine?.(id);
  }

  place() {
    const target = this.target;
    if (!target) return;
    const id = this.world.get(target.x, target.y, target.z);
    if (BLOCKS[id]?.plant) return;
    const entry = this.inventory.entry();
    const cell = {
      x: target.x + target.normal.x,
      y: target.y + target.normal.y,
      z: target.z + target.normal.z,
    };
    if (this.world.get(cell.x, cell.y, cell.z) !== BLOCK.AIR) return;

    if (entry.kind === 'seed') {
      if (target.normal.y !== 1) return;
      if (!this.world.canRoot(cell.x, cell.y, cell.z)) {
        this.audio.deny();
        return;
      }
      if (!this.inventory.take(entry)) {
        this.audio.deny();
        return;
      }
      const now = performance.now() / 1000;
      this.garden.plant(cell.x, cell.y, cell.z, now);
      return;
    }

    if (!this.inventory.take(entry)) {
      this.audio.deny();
      return;
    }
    if (this.overlapsPlayer(cell)) {
      this.inventory.addBlock(entry.id, 1);
      this.audio.deny();
      return;
    }
    this.world.set(cell.x, cell.y, cell.z, entry.id);
    this.audio.place();
    this.effects.dust({ x: cell.x + 0.5, y: cell.y + 0.1, z: cell.z + 0.5 });
  }

  overlapsPlayer(cell) {
    const hw = GAME.playerHalfWidth;
    const p = this.player.position;
    return (
      cell.x + 1 > p.x - hw && cell.x < p.x + hw &&
      cell.z + 1 > p.z - hw && cell.z < p.z + hw &&
      cell.y + 1 > p.y && cell.y < p.y + GAME.playerHeight
    );
  }
}
