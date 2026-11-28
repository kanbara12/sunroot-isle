// Screenshot staging: ?shot=title|play|twist|end sets up a specific, repeatable
// scene with the game's real systems, freezes it, and sets window.__shotReady.
// Nothing here is painted or composited; it is the running game pointed at a
// composed moment.

import { BLOCK, GAME, WORLD_SIZE } from './config.js';

export function isShot() {
  return new URLSearchParams(window.location.search).has('shot');
}

function placeCamera(THREE, view, eye, yaw, pitch) {
  view.camera.position.set(eye.x, eye.y, eye.z);
  view.camera.rotation.set(pitch, yaw, 0, 'YXZ');
}

function lookAngles(eye, target) {
  const dx = target.x - eye.x;
  const dy = target.y - eye.y;
  const dz = target.z - eye.z;
  const horizontal = Math.hypot(dx, dz) || 1;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, horizontal) };
}

function plantAt(world, x, z, stage) {
  const top = world.topY(x, z);
  if (top < 0) return;
  const y = top + 1;
  world.set(x, y, z, stage === 0 ? BLOCK.SEEDLING : BLOCK.STALK);
  if (stage === 2) {
    world.set(x, y + 1, z, BLOCK.BLOOM);
    world.addPlant(x, y, z, 2, 0);
  } else {
    world.addPlant(x, y, z, stage, 0);
  }
  const plant = world.plants.get(world.plantKey(x, y, z));
  if (plant) plant.nextAt = Number.MAX_SAFE_INTEGER;
}

function southEdge(world, x) {
  for (let z = WORLD_SIZE.z - 2; z > 8; z -= 1) {
    if (world.topY(x, z) >= 0) return z;
  }
  return 60;
}

function scoreHud(hud, inventory, score, wave, isleFraction) {
  hud.showPlaying();
  hud.setScore(score);
  hud.setWave(wave);
  hud.setIsle(isleFraction);
  hud.refreshHotbar();
}

export function setupShot(ctx) {
  const {
    THREE, view, world, terrain, player, garden, crumble, inventory, hud, effects, params,
    startRun,
  } = ctx;
  const name = params.get('shot') || 'title';
  const seed = Number(params.get('seed') || 7);
  const stage = { frozen: false, started: 0, ready: false, update: () => {}, start: () => {} };

  const freeze = (now) => {
    if (stage.frozen) return;
    stage.frozen = true;
    stage.ready = true;
    document.documentElement.dataset.shotReady = '1';
    window.__shotReady = true;
  };

  document.body.classList.add('shot');

  if (name === 'title') {
    world.generate(seed);
    terrain.clear();
    terrain.rebuildAll();
    garden.reset(performance.now() / 1000);
    hud.showTitle();
    // Low and close enough that the whole isle hangs in the top half of the frame.
    const eye = { x: 64, y: 34, z: 80 };
    const angles = lookAngles(eye, { x: 30, y: 20, z: 30 });
    placeCamera(THREE, view, eye, angles.yaw, angles.pitch);
    stage.start = () => { stage.started = performance.now() / 1000; };
    stage.update = (now) => {
      garden.update(now);
      terrain.flushDirty();
      placeCamera(THREE, view, eye, angles.yaw, angles.pitch);
      if (now - stage.started > 0.5) freeze(now);
    };
    return stage;
  }

  if (name === 'end') {
    startRun(seed);
    const x = 32;
    const edge = southEdge(world, x);
    const top = world.topY(x, edge);
    // Show the bitten rim the fall came from, from just outside the isle.
    world.crumbleRing(crumble.rng, 900);
    const eye = { x: x + 2.5, y: top + 10, z: edge + 17 };
    const angles = lookAngles(eye, { x: x, y: top + 1, z: edge - 6 });
    placeCamera(THREE, view, eye, angles.yaw, angles.pitch);
    hud.showEnd({
      won: false,
      reason: 'You built past the last root, and the rim took the rest.',
      score: 7,
      wave: 4,
      time: '2:14',
    });
    stage.start = () => { stage.started = performance.now() / 1000; };
    stage.update = (now) => {
      if (stage.frozen) return;
      terrain.flushDirty();
      placeCamera(THREE, view, eye, angles.yaw, angles.pitch);
      if (now - stage.started > 0.4) freeze(now);
    };
    return stage;
  }

  if (name === 'twist') {
    startRun(seed);
    const x = 32;
    const edge = southEdge(world, x);
    const top = world.topY(x, edge);
    // Garden on the safe side of the lip, then watch the lip go.
    plantAt(world, x - 3, edge - 2, 0);
    plantAt(world, x - 2, edge - 3, 2);
    plantAt(world, x + 2, edge - 2, 1);
    plantAt(world, x + 4, edge - 3, 2);
    const eye = { x: x + 4, y: top - 6, z: edge + 11 };
    const angles = lookAngles(eye, { x: x - 2, y: top + 2, z: edge - 4 });
    placeCamera(THREE, view, eye, angles.yaw, angles.pitch);
    scoreHud(hud, inventory, 6, 2, 0.78);
    crumble.reset(seed);
    crumble.timer = 0.001;
    stage.start = () => { stage.started = performance.now() / 1000; };
    stage.update = (now, dt) => {
      placeCamera(THREE, view, eye, angles.yaw, angles.pitch);
      if (stage.frozen) return;
      garden.update(now);
      crumble.update(dt, now);
      terrain.flushDirty();
      hud.setRim(4.4, GAME.crumbleEvery);
      hud.setWave(crumble.wave);
      if (now - stage.started > 0.65) {
        crumble.timer = 4.4;
        hud.setRim(4.4, GAME.crumbleEvery);
        freeze(now);
      }
    };
    return stage;
  }

  // The "play" shot: first-person on the flat spawn meadow, a worked garden in
  // every growth stage, a plank path, a cairn with an emberheart, and the rim
  // clock running.
  startRun(seed);
  const meadow = world.topY(31, 41);

  const gardenRows = [
    [28, 39, 0], [30, 39, 1], [32, 39, 2], [34, 39, 1], [36, 39, 2],
    [29, 37, 1], [31, 37, 2], [33, 37, 0], [35, 37, 1],
    [28, 35, 2], [30, 35, 1], [32, 35, 2], [34, 35, 2], [36, 35, 0],
    [31, 33, 2], [33, 33, 1], [35, 33, 2],
  ];
  for (const [gx, gz, growth] of gardenRows) {
    world.set(gx, meadow, gz, BLOCK.TURF);
    plantAt(world, gx, gz, growth);
  }

  // A plank walk on the left and a stone cairn with an emberheart on top.
  for (let z = 35; z <= 43; z += 1) world.set(26, meadow, z, BLOCK.PLANK);
  for (let i = 1; i <= 3; i += 1) world.set(37, meadow + i, 32, BLOCK.STONE);
  world.set(37, meadow + 4, 32, BLOCK.EMBER);
  // Two blocks already dug out of the turf.
  world.set(25, meadow, 39, BLOCK.AIR);
  world.set(25, meadow, 40, BLOCK.AIR);
  world.set(24, meadow, 39, BLOCK.AIR);

  inventory.counts.set(String(BLOCK.TURF), 11);
  inventory.counts.set(String(BLOCK.SOIL), 9);
  inventory.counts.set(String(BLOCK.STONE), 6);
  inventory.counts.set(String(BLOCK.PLANK), 14);
  inventory.counts.set('seed', 5);
  inventory.emit();
  scoreHud(hud, inventory, 4, 1, 0.92);

  const eye = { x: 31.5, y: meadow + GAME.eyeHeight, z: 43.5 };
  player.position = { x: 31.5, y: meadow + 1, z: 43.5 };
  player.velocity = { x: 0, y: 0, z: 0 };
  const angles = lookAngles(eye, { x: 31.5, y: meadow + 1.3, z: 36 });
  placeCamera(THREE, view, eye, angles.yaw, angles.pitch);
  crumble.timer = 17.4;
  stage.start = () => { stage.started = performance.now() / 1000; };
  stage.update = (now) => {
    placeCamera(THREE, view, eye, angles.yaw, angles.pitch);
    if (stage.frozen) return;
    garden.update(now);
    hud.setRim(17.4, GAME.crumbleEvery);
    terrain.flushDirty();
    if (now - stage.started > 1.0) freeze(now);
  };
  return stage;
}
