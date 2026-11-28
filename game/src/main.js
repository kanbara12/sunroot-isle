// Sunroot Isle: boot, the title/play/pause/end state machine, and the frame loop.
// The island itself lives in world.js; this file decides what the player is doing.

import * as THREE from '../vendor/three.module.min.js';
import { makeBlockAtlas } from './textures.js';
import { createView } from './scene.js';
import { World } from './world.js';
import { TerrainView } from './terrain.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Inventory } from './inventory.js';
import { Garden } from './garden.js';
import { RimCrumble } from './crumble.js';
import { Effects } from './effects.js';
import { Soundboard } from './audio.js';
import { Hud } from './hud.js';
import { Interaction } from './interaction.js';
import { GAME, BLOCK } from './config.js';
import { setupShot, isShot } from './shots.js';

const canvas = document.getElementById('game');
const view = createView(THREE, canvas);
const atlas = makeBlockAtlas(THREE);
const effects = new Effects(THREE, view.scene);
const audio = new Soundboard();
const inventory = new Inventory();
const hud = new Hud(atlas.canvas, inventory);
const world = new World(7);
const terrain = new TerrainView(THREE, view.scene, atlas.texture, world);
const player = new Player(world);
const input = new Input(canvas);
const garden = new Garden(world, effects, audio, (plant, stage) => {
  audio.grow(stage);
  if (stage === 2) {
    effects.bloomSpark({ x: plant.x + 0.5, y: plant.y + 1.1, z: plant.z + 0.5 });
  }
});
const interaction = new Interaction(world, terrain, garden, effects, audio, inventory, player);
const crumble = new RimCrumble(world, effects, audio, {
  onWarning: () => {
    hud.toast('The rim is groaning…');
    effects.addShake(0.08);
  },
  onWave: (wave) => {
    hud.toast('The rim gave way!');
    hud.setWave(wave);
  },
});

let state = 'title';
let score = 0;
let elapsed = 0;
let startTurf = 1;
let integrityClock = 0;
let runSeed = 7;
const shotMode = isShot();
let shotStage = null;
let frameCount = 0;
let lastFrame = performance.now();

interaction.onHarvest = (reward) => {
  score += reward.sunstones;
  inventory.addSeeds(reward.seeds);
  inventory.addPlanks(reward.planks);
  hud.setScore(score);
  hud.toast(`+${reward.sunstones} Sunstone  ·  +${reward.seeds} seeds  ·  +${reward.planks} planks`);
  effects.addShake(0.05);
  if (score >= GAME.goal) {
    endRun(true, 'Twelve Sunstones fill the basket, and the isle still floats.');
  }
};

interaction.onMine = (id) => {
  if (id === BLOCK.EMBER) hud.toast('Emberheart! +3 seeds');
};

input.onRestart = () => {
  if (state === 'ended') restartRun();
};

input.onLockChange = (locked) => {
  if (shotMode) return;
  if (!locked && state === 'playing') {
    state = 'paused';
    hud.showPause(true);
  } else if (locked && state === 'paused') {
    state = 'playing';
    hud.showPause(false);
  }
};

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function newSeed() {
  return 1 + Math.floor(Math.random() * 999999);
}

function startRun(seed = newSeed()) {
  runSeed = seed;
  score = 0;
  elapsed = 0;
  integrityClock = 0;
  state = 'playing';
  world.generate(seed);
  terrain.clear();
  terrain.rebuildAll();
  inventory.reset();
  garden.reset(performance.now() / 1000);
  player.spawnAt(31.5, 41.5, 0);
  crumble.reset(seed);
  startTurf = Math.max(1, world.livingColumns());
  hud.hideEnd();
  hud.showPlaying();
  hud.setScore(0);
  hud.setWave(0);
  hud.setIsle(1);
  hud.setRim(GAME.crumbleEvery, GAME.crumbleEvery);
  audio.unlock();
}

function endRun(won, reason) {
  if (state === 'ended') return;
  state = 'ended';
  input.releaseLock();
  hud.showEnd({
    won,
    reason,
    score,
    wave: crumble.wave,
    time: formatTime(elapsed),
  });
  if (won) audio.win();
  else audio.lose();
  effects.addShake(won ? 0.12 : 0.35);
}

function restartRun() {
  hud.hideEnd();
  startRun(newSeed());
  if (!shotMode) input.requestLock();
}

function updateLook() {
  const delta = input.consumeLook();
  if (delta.x === 0 && delta.y === 0) return;
  player.yaw -= delta.x * 0.0023;
  player.pitch -= delta.y * 0.0023;
  player.clampLook();
}

function updatePlaying(dt, now) {
  elapsed += dt;
  updateLook();
  player.update(dt, input);

  const selected = input.consumeSelect();
  if (selected > 0) inventory.select(selected - 1);
  const wheel = input.consumeWheel();
  if (wheel !== 0) inventory.scroll(wheel);

  interaction.update(dt);
  interaction.aim();
  hud.setTarget(Boolean(interaction.target));
  if (input.consumeBreak()) interaction.mine();
  if (input.consumePlace()) interaction.place();

  garden.update(now);
  crumble.update(dt, now);
  hud.setRim(crumble.secondsLeft, GAME.crumbleEvery);
  terrain.flushDirty();

  integrityClock += dt;
  if (integrityClock > 1.5) {
    integrityClock = 0;
    const turf = world.livingColumns();
    hud.setIsle(turf / startTurf);
    if (turf < GAME.minLivingColumns) {
      endRun(false, 'The rim ate through the last root. There is nothing left to stand on.');
    }
  }

  if (player.position.y < GAME.lowestSafeY) {
    endRun(false, 'You stepped into open sky. The isle kept floating without you.');
  }

  applyPlayerCamera();
}

function applyPlayerCamera() {
  const eye = player.eye();
  const shake = effects.shake;
  view.camera.position.set(
    eye.x + (Math.random() - 0.5) * shake,
    eye.y + (Math.random() - 0.5) * shake,
    eye.z + (Math.random() - 0.5) * shake,
  );
  view.camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
}

function updateTitle(now, dt) {
  player.yaw += dt * 0.055;
  const center = { x: 32, y: 21, z: 32 };
  const radius = 74;
  const height = 44;
  view.camera.position.set(
    center.x + Math.sin(player.yaw) * radius,
    height,
    center.z + Math.cos(player.yaw) * radius,
  );
  view.camera.lookAt(center.x, center.y, center.z);
  garden.update(now);
  effects.update(dt);
  terrain.flushDirty();
}

function updateEnded(dt) {
  effects.update(dt);
  view.camera.rotation.set(-0.12, view.camera.rotation.y + dt * 0.03, 0, 'YXZ');
}

function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0, now - lastFrame));
  lastFrame = now;
  frameCount += 1;

  view.drift(now);

  if (shotStage) {
    shotStage.update(now, dt);
  } else if (state === 'title') {
    updateTitle(now, dt);
  } else if (state === 'playing') {
    updatePlaying(dt, now);
  } else if (state === 'ended') {
    updateEnded(dt);
  }

  effects.update(shotStage?.frozen ? 0 : dt);
  view.renderer.render(view.scene, view.camera);
}

view.resize();
window.addEventListener('resize', () => view.resize());

document.getElementById('begin').addEventListener('click', () => {
  audio.unlock();
  if (state === 'title') startRun(newSeed());
  hud.showPlaying();
  if (!shotMode) input.requestLock();
});

document.getElementById('resume').addEventListener('click', () => {
  if (state === 'paused') {
    input.requestLock();
  }
});

document.getElementById('restart').addEventListener('click', () => {
  restartRun();
});

canvas.addEventListener('click', () => {
  if (state === 'playing' && !input.locked && !shotMode) input.requestLock();
});

// A small handle for screenshot staging and automated play-testing.
window.__sunroot = {
  view,
  world,
  player,
  crumble,
  effects,
  atlas,
  inventory,
  garden,
  input,
  interaction,
  terrain,
  startRun,
  state: () => state,
  score: () => score,
};

if (shotMode) {
  shotStage = setupShot({
    THREE,
    view,
    world,
    terrain,
    player,
    garden,
    crumble,
    inventory,
    hud,
    effects,
    audio,
    params: new URLSearchParams(window.location.search),
    startRun,
    endRun,
    formatTime,
  });
  shotStage.start?.();
  window.__sunroot.stage = shotStage;
} else {
  world.generate(7);
  terrain.rebuildAll();
  garden.reset(performance.now() / 1000);
  hud.showTitle();
}

requestAnimationFrame(frame);
