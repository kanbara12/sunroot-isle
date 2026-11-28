// The twist: every thirty seconds the island's outermost shoulder breaks away.
// The wave is computed at once but falls over a second, in a shower of debris.

import { GAME } from './config.js';
import { makeRng } from './random.js';

const DEBRIS_COLOR = {
  1: 0x6cbf70,
  2: 0x84543a,
  3: 0x73869a,
  4: 0xffb058,
  5: 0xb5865a,
  8: 0xff9d52,
  9: 0x44526a,
};

export class RimCrumble {
  constructor(world, effects, audio, callbacks = {}) {
    this.world = world;
    this.effects = effects;
    this.audio = audio;
    this.callbacks = callbacks;
    this.timer = GAME.crumbleEvery;
    this.wave = 0;
    this.queue = [];
    this.warned = false;
    this.rng = makeRng(0xc0ffee);
    this.waveStartedAt = 0;
    this.chunksPerWave = 0;
  }

  reset(seed = 1) {
    this.timer = GAME.crumbleEvery;
    this.wave = 0;
    this.queue = [];
    this.warned = false;
    this.rng = makeRng(seed * 31 + 0xc0ffee);
  }

  get secondsLeft() {
    return Math.max(0, this.timer);
  }

  get warning() {
    return this.timer <= GAME.crumbleWarn;
  }

  startWave(now) {
    this.wave += 1;
    this.waveStartedAt = now;
    this.audio.crumble();
    this.effects.addShake(0.5);
    const removed = this.world.crumbleRing(this.rng, 900);
    this.queue = removed.map((block, index) => ({
      ...block,
      at: index * 0.004 + this.rng() * 0.35,
    }));
    this.timer = GAME.crumbleEvery;
    this.warned = false;
    this.chunksPerWave = 0;
    this.callbacks.onWave?.(this.wave, removed.length);
  }

  update(dt, now) {
    this.timer -= dt;
    if (this.timer <= GAME.crumbleWarn && !this.warned) {
      this.warned = true;
      this.audio.warning();
      this.callbacks.onWarning?.(this.wave + 1);
    }
    if (this.timer <= 0) this.startWave(now);

    if (this.queue.length > 0) {
      const limit = now - this.waveStartedAt;
      let keep = 0;
      for (const block of this.queue) {
        if (block.at > limit) {
          this.queue[keep] = block;
          keep += 1;
          continue;
        }
        const center = { x: block.x + 0.5, y: block.y + 0.5, z: block.z + 0.5 };
        if (this.chunksPerWave < 90 && this.rng() < 0.18) {
          this.chunksPerWave += 1;
          this.effects.spawnBlockDebris(center.x, center.y, center.z, DEBRIS_COLOR[block.id] ?? 0xd8bb9a);
        }
        if (this.rng() < 0.35) {
          this.effects.spawn(
            center.x,
            center.y,
            center.z,
            DEBRIS_COLOR[block.id] ?? 0xd8bb9a,
            0.4,
            0.8,
            13,
            1.4 + this.rng(),
          );
        }
        this.callbacks.onBlockRemoved?.(block);
      }
      this.queue.length = keep;
    }
  }

}
