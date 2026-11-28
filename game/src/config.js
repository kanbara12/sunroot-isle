// Sunroot Isle's own block set and tuning. Nothing here comes from another game:
// the palette is a sunset-over-teal world with warm soil, blue-grey basalt and a
// single glowing ore.

export const WORLD_SIZE = Object.freeze({ x: 64, y: 48, z: 64 });
export const CHUNK_SIZE = 16;
export const ISLAND_RADIUS = 30;

export const BLOCK = Object.freeze({
  AIR: 0,
  TURF: 1,
  SOIL: 2,
  STONE: 3,
  EMBER: 4,
  PLANK: 5,
  SEEDLING: 6,
  STALK: 7,
  BLOOM: 8,
  DEEPSTONE: 9,
  TUFT: 10,
});

export const TILE = Object.freeze({
  TURF_TOP: 0,
  TURF_SIDE: 1,
  SOIL: 2,
  STONE: 3,
  EMBER: 4,
  PLANK: 5,
  DEEPSTONE: 6,
  SEEDLING: 7,
  STALK: 8,
  BLOOM: 9,
  TUFT: 10,
});

export const ATLAS_COLUMNS = 8;
export const ATLAS_ROWS = 2;
export const TILE_PIXELS = 16;

const cube = (name, top, side, bottom, note) => ({
  name,
  note,
  solid: true,
  plant: false,
  tiles: { top, side, bottom },
});

const plant = (name, tile, height, note) => ({
  name,
  note,
  solid: false,
  plant: true,
  height,
  tiles: { top: tile, side: tile, bottom: tile },
});

export const BLOCKS = Object.freeze({
  [BLOCK.TURF]: cube('Turf', TILE.TURF_TOP, TILE.TURF_SIDE, TILE.SOIL, 'Living topsoil. Seeds take root here.'),
  [BLOCK.SOIL]: cube('Soil', TILE.SOIL, TILE.SOIL, TILE.SOIL, 'Packed island earth.'),
  [BLOCK.STONE]: cube('Basalt', TILE.STONE, TILE.STONE, TILE.STONE, 'Cool blue stone from the isle\'s bones.'),
  [BLOCK.EMBER]: cube('Emberheart', TILE.EMBER, TILE.EMBER, TILE.EMBER, 'A warm vein. Mining it scatters seeds.'),
  [BLOCK.PLANK]: cube('Driftplank', TILE.PLANK, TILE.PLANK, TILE.PLANK, 'Salvaged boards, good for building out.'),
  [BLOCK.SEEDLING]: plant('Seedling', TILE.SEEDLING, 0.5, 'A seed has taken.'),
  [BLOCK.STALK]: plant('Stalk', TILE.STALK, 0.95, 'The sunroot is reaching.'),
  [BLOCK.BLOOM]: plant('Sunbloom', TILE.BLOOM, 1.2, 'Harvest it for Sunstones and seeds.'),
  [BLOCK.DEEPSTONE]: cube('Deepstone', TILE.DEEPSTONE, TILE.DEEPSTONE, TILE.DEEPSTONE, 'The cold underside of the isle.'),
  [BLOCK.TUFT]: plant('Tuft', TILE.TUFT, 0.45, 'Wispy meadow grass.'),
});

export const SEED_ITEM = 'seed';

// The hotbar: four building blocks and the seed pouch.
export const HOTBAR = Object.freeze([
  { kind: 'block', id: BLOCK.TURF, key: '1' },
  { kind: 'block', id: BLOCK.SOIL, key: '2' },
  { kind: 'block', id: BLOCK.STONE, key: '3' },
  { kind: 'block', id: BLOCK.PLANK, key: '4' },
  { kind: 'seed', key: '5' },
]);

export const GAME = Object.freeze({
  goal: 12,
  crumbleEvery: 30,
  crumbleWarn: 6,
  stageSeconds: [3.0, 3.8, 4.2],
  reach: 6.5,
  gravity: 27,
  walkSpeed: 5.1,
  sprintSpeed: 7.6,
  jumpSpeed: 8.4,
  eyeHeight: 1.62,
  playerHalfWidth: 0.3,
  playerHeight: 1.72,
  breakCooldown: 0.16,
  lowestSafeY: -7,
  minLivingColumns: 45,
});

export const START_STOCK = Object.freeze({
  [BLOCK.TURF]: 16,
  [BLOCK.SOIL]: 16,
  [BLOCK.STONE]: 10,
  [BLOCK.PLANK]: 6,
  [SEED_ITEM]: 6,
});

export const COLORS = Object.freeze({
  sky: 0xf7b98a,
  horizon: 0xf2dcc0,
  fog: 0xf0c39b,
  sun: 0xffe9c4,
  bloom: 0xffb45e,
  danger: 0xff6a4d,
});
