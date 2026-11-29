// Seeds are the island's only renewable source of blocks, and they grow through
// three readable stages: a seedling, then a stalk, then a sunbloom you harvest.

import { BLOCK, GAME } from './config.js';

export class Garden {
  constructor(world, effects, audio, onStage) {
    this.world = world;
    this.effects = effects;
    this.audio = audio;
    this.onStage = onStage;
  }

  reset(now) {
    let stagger = 0;
    for (const plant of this.world.plants.values()) {
      stagger += 0.45;
      plant.nextAt = plant.stage < 2 ? now + stagger + GAME.stageSeconds[plant.stage] : now;
    }
  }

  plant(x, y, z, now) {
    if (!this.world.canRoot(x, y, z)) return false;
    this.world.set(x, y, z, BLOCK.SEEDLING);
    this.world.plants.set(this.world.plantKey(x, y, z), {
      x,
      y,
      z,
      stage: 0,
      plantedAt: now,
      nextAt: now + GAME.stageSeconds[0],
    });
    this.effects.dust({ x: x + 0.5, y: y + 0.2, z: z + 0.5 });
    this.audio.plant();
    return true;
  }

  findPlantAt(x, y, z) {
    for (let up = 0; up <= 2; up += 1) {
      const plant = this.world.plants.get(this.world.plantKey(x, y - up, z));
      if (plant) return plant;
    }
    return null;
  }

  update(now) {
    for (const [key, plant] of [...this.world.plants]) {
      const baseId = this.world.get(plant.x, plant.y, plant.z);
      if (baseId !== BLOCK.SEEDLING && baseId !== BLOCK.STALK) {
        this.world.plants.delete(key);
        continue;
      }
      // Roots need their ground: dig out the turf and the plant goes with it.
      const ground = this.world.get(plant.x, plant.y - 1, plant.z);
      if (ground !== BLOCK.TURF && ground !== BLOCK.SOIL) {
        this.clearAt(plant.x, plant.y, plant.z);
        continue;
      }
      if (plant.stage >= 2 || now < plant.nextAt) continue;
      if (plant.stage === 0) {
        this.world.set(plant.x, plant.y, plant.z, BLOCK.STALK);
        plant.stage = 1;
        plant.nextAt = now + GAME.stageSeconds[1];
        this.onStage?.(plant, 1);
      } else {
        if (this.world.get(plant.x, plant.y + 1, plant.z) !== BLOCK.AIR) {
          plant.nextAt = now + 0.8;
          continue;
        }
        this.world.set(plant.x, plant.y + 1, plant.z, BLOCK.BLOOM);
        plant.stage = 2;
        this.onStage?.(plant, 2);
      }
    }
  }

  harvest(plant) {
    if (!plant || plant.stage < 2) return null;
    const { x, y, z } = plant;
    const baseId = this.world.get(x, y, z);
    const topId = this.world.get(x, y + 1, z);
    if (baseId !== BLOCK.STALK || topId !== BLOCK.BLOOM) {
      this.world.plants.delete(this.world.plantKey(x, y, z));
      return null;
    }
    this.world.set(x, y, z, BLOCK.AIR);
    this.world.set(x, y + 1, z, BLOCK.AIR);
    this.world.plants.delete(this.world.plantKey(x, y, z));
    this.effects.bloomSpark({ x: x + 0.5, y: y + 1, z: z + 0.5 });
    this.audio.harvest();
    return { sunstones: 1, seeds: 2, planks: 2 };
  }

  // Called when a player or the crumbling rim removes a plant's cells.
  clearAt(x, y, z) {
    const plant = this.findPlantAt(x, y, z);
    if (!plant) return;
    this.world.plants.delete(this.world.plantKey(plant.x, plant.y, plant.z));
    this.world.set(plant.x, plant.y, plant.z, BLOCK.AIR);
    if (this.world.isPlant(plant.x, plant.y + 1, plant.z)) {
      this.world.set(plant.x, plant.y + 1, plant.z, BLOCK.AIR);
    }
  }
}
