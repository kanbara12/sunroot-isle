// All art is painted here, pixel by pixel, into one texture atlas. No image files,
// no borrowed textures: every tile below is drawn from the island's palette.

import { ATLAS_COLUMNS, ATLAS_ROWS, TILE_PIXELS, TILE } from './config.js';

const half = (rng) => rng() < 0.5;

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function speckle(paint, rng, colors, chance = 0.18, size = 1) {
  for (let y = 0; y < TILE_PIXELS; y += 1) {
    for (let x = 0; x < TILE_PIXELS; x += 1) {
      if (rng() < chance) {
        paint(x, y, colors[Math.floor(rng() * colors.length)], size);
      }
    }
  }
}

function drawTurfTop(paint, rng) {
  paint.rect(0, 0, 16, 16, '#549b61');
  speckle(paint, rng, ['#5fa86b', '#4b8c58', '#67b172'], 0.2);
  for (let i = 0; i < 8; i += 1) {
    const x = Math.floor(rng() * 16);
    const y = Math.floor(rng() * 16);
    paint(x, y, rng() < 0.5 ? '#7fc287' : '#447f52');
  }
  // a few tiny pale flowers
  for (let i = 0; i < 2; i += 1) {
    paint(Math.floor(rng() * 16), Math.floor(rng() * 16), '#f2e2ab');
  }
}

function drawTurfSide(paint, rng) {
  paint.rect(0, 0, 16, 4, '#5c9c64');
  paint.rect(0, 4, 16, 12, '#7b4d33');
  speckle(paint, rng, ['#8d5d3d', '#653d2a', '#a06a45'], 0.3);
  for (let x = 0; x < 16; x += 1) {
    const depth = 2 + Math.floor(rng() * 4);
    for (let y = 0; y < depth; y += 1) {
      paint(x, y, y === depth - 1 ? '#4a8a58' : '#5fae6d');
    }
  }
  for (let i = 0; i < 4; i += 1) {
    paint(Math.floor(rng() * 16), 5 + Math.floor(rng() * 10), '#5a3423');
  }
}

function drawSoil(paint, rng) {
  paint.rect(0, 0, 16, 16, '#74462e');
  speckle(paint, rng, ['#815034', '#663d27', '#6d452c'], 0.28);
  for (let i = 0; i < 5; i += 1) {
    const x = Math.floor(rng() * 15);
    const y = Math.floor(rng() * 15);
    paint(x, y, '#a3764f', 2);
  }
  for (let i = 0; i < 3; i += 1) {
    paint(Math.floor(rng() * 16), Math.floor(rng() * 16), '#4f3120');
  }
}

function drawStone(paint, rng) {
  paint.rect(0, 0, 16, 16, '#6d8095');
  speckle(paint, rng, ['#7d90a4', '#5b6e83', '#8496a8'], 0.3);
  for (let i = 0; i < 3; i += 1) {
    let x = Math.floor(rng() * 14);
    let y = 2 + Math.floor(rng() * 11);
    const len = 2 + Math.floor(rng() * 4);
    for (let k = 0; k < len; k += 1) {
      paint(x + k, y + (rng() < 0.4 ? 1 : 0), '#4f6276');
    }
  }
}

function drawEmber(paint, rng) {
  paint.rect(0, 0, 16, 16, '#5c6c84');
  speckle(paint, rng, ['#6b7c94', '#4d5d73'], 0.28);
  const veins = [
    [[3, 2], [4, 3], [4, 4], [5, 5], [6, 6], [7, 6]],
    [[11, 9], [10, 10], [9, 10], [8, 11], [7, 12]],
    [[12, 3], [11, 4], [10, 4], [9, 5]],
  ];
  for (const vein of veins) {
    for (const [x, y] of vein) {
      paint(x, y, '#f6b04a');
      paint(x, y + 1, '#c9662e');
    }
  }
  paint(6, 6, '#ffe6a3');
  paint(8, 11, '#ffe6a3');
  paint(9, 5, '#ffe6a3');
}

function drawPlank(paint, rng) {
  paint.rect(0, 0, 16, 16, '#b07f4f');
  for (let y = 0; y < 16; y += 4) {
    paint.rect(0, y, 16, 1, '#8a5f38');
    paint.rect(0, y + 1, 16, 1, '#bd8d5c');
  }
  for (let i = 0; i < 10; i += 1) {
    const y = Math.floor(rng() * 16);
    const x = Math.floor(rng() * 12);
    for (let k = 0; k < 2 + Math.floor(rng() * 3); k += 1) {
      paint(x + k, y, '#9c6c42');
    }
  }
  paint(2, 2, '#5c3d24');
  paint(13, 6, '#5c3d24');
  paint(5, 10, '#5c3d24');
  paint(10, 14, '#5c3d24');
}

function drawDeepstone(paint, rng) {
  paint.rect(0, 0, 16, 16, '#3e4c63');
  speckle(paint, rng, ['#4a5870', '#334053', '#55647c'], 0.32);
  for (let i = 0; i < 6; i += 1) {
    paint(Math.floor(rng() * 16), Math.floor(rng() * 16), '#71809a');
  }
}

function drawSeedling(paint, rng) {
  // transparent tile, two cotyledons on a short stem
  paint.rect(7, 8, 2, 8, '#4f9a63');
  paint.rect(5, 6, 2, 3, '#8fdc8c');
  paint.rect(9, 5, 2, 3, '#a6e79a');
  paint(8, 9, '#c9f0a5');
  paint(4, 8, '#69b975');
  paint(11, 4, '#7dcb82');
  if (rng() < 0.5) paint(6, 4, '#b5efb0');
}

function drawStalk(paint, rng) {
  paint.rect(6, 0, 4, 16, '#3f8455');
  paint.rect(7, 0, 2, 16, '#79c477');
  paint.rect(8, 0, 1, 16, '#a3e29b');
  for (let y = 2; y < 15; y += 4) {
    paint.rect(1, y, 5, 3, '#8edb84');
    paint.rect(10, y + 2, 5, 3, '#74c477');
    paint(1, y + 2, '#5aa363');
    paint(14, y + 4, '#5aa363');
    paint(2, y, '#cdf3ae');
    paint(12, y + 3, '#cdf3ae');
  }
  paint(5, 5, '#32704a');
  paint(10, 12, '#32704a');
}

function drawBloom(paint, rng) {
  // a warm sunbloom: broad petals around a lit heart, big enough to read at a glance
  const petals = [
    [5, 0, 6, 5], [0, 4, 5, 6], [11, 4, 5, 6], [4, 9, 8, 4],
    [5, 1, 6, 3], [2, 4, 4, 6], [10, 4, 4, 6],
  ];
  for (const [x, y, w, h] of petals) {
    paint.rect(x, y, w, h, rng() < 0.45 ? '#ef7b52' : '#ffb15e');
  }
  paint.rect(4, 1, 8, 2, '#ffd08a');
  paint.rect(1, 5, 3, 4, '#ff9f62');
  paint.rect(12, 5, 3, 4, '#ff9f62');
  paint.rect(6, 3, 4, 5, '#ffd985');
  paint.rect(7, 4, 2, 3, '#fff4c2');
  paint.rect(7, 12, 2, 4, '#4f9a63');
  paint.rect(3, 13, 4, 1, '#7dcb82');
  paint.rect(9, 14, 4, 1, '#7dcb82');
  paint(4, 2, '#ffe2a0');
}

function drawTuft(paint, rng) {
  const blades = [
    [7, 15, 2, 8], [5, 15, 1, 5], [4, 12, 1, 4], [9, 15, 1, 6],
    [11, 13, 1, 4], [6, 15, 1, 3], [10, 15, 1, 3], [8, 15, 1, 7],
  ];
  for (const [x, y, w, h] of blades) {
    paint.rect(x, y - h, w, h, rng() < 0.5 ? '#5c9f63' : '#78bd70');
  }
  paint(7, 7, '#b6e29a');
  paint(9, 9, '#b6e29a');
  paint(4, 8, '#c8ecab');
  paint(11, 9, '#4f8d5a');
}

const PAINTERS = {
  [TILE.TURF_TOP]: drawTurfTop,
  [TILE.TURF_SIDE]: drawTurfSide,
  [TILE.SOIL]: drawSoil,
  [TILE.STONE]: drawStone,
  [TILE.EMBER]: drawEmber,
  [TILE.PLANK]: drawPlank,
  [TILE.DEEPSTONE]: drawDeepstone,
  [TILE.SEEDLING]: drawSeedling,
  [TILE.STALK]: drawStalk,
  [TILE.BLOOM]: drawBloom,
  [TILE.TUFT]: drawTuft,
};

export function makeBlockAtlas(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLUMNS * TILE_PIXELS;
  canvas.height = ATLAS_ROWS * TILE_PIXELS;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Each tile is painted on its own little canvas first. A brush that runs
  // past its tile edge then clips instead of leaking into a neighbour.
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = TILE_PIXELS;
  tileCanvas.height = TILE_PIXELS;
  const tileCtx = tileCanvas.getContext('2d');

  for (const [tileKey, painter] of Object.entries(PAINTERS)) {
    const tile = Number(tileKey);
    const ox = (tile % ATLAS_COLUMNS) * TILE_PIXELS;
    const oy = Math.floor(tile / ATLAS_COLUMNS) * TILE_PIXELS;
    const rng = makeRng(1009 + tile * 7919);
    tileCtx.clearRect(0, 0, TILE_PIXELS, TILE_PIXELS);
    const paint = (x, y, color, size = 1) => {
      if (!color || color === 'clear') return;
      tileCtx.fillStyle = color;
      tileCtx.fillRect(x, y, size, size);
    };
    paint.rect = (x, y, w, h, color) => {
      tileCtx.fillStyle = color;
      tileCtx.fillRect(x, y, w, h);
    };
    painter(paint, rng);
    ctx.drawImage(tileCanvas, ox, oy);
  }

  const texture = new THREE.CanvasTexture(canvas);
  // Tiles are addressed top-down, the same way they were painted.
  texture.flipY = false;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { canvas, texture };
}

// The tile's atlas rectangle, inset slightly so mipmaps never sample a neighbour.
export function tileRect(tile) {
  const inset = 0.35 / TILE_PIXELS;
  const u0 = (tile % ATLAS_COLUMNS) / ATLAS_COLUMNS + inset / ATLAS_COLUMNS;
  const u1 = (tile % ATLAS_COLUMNS + 1) / ATLAS_COLUMNS - inset / ATLAS_COLUMNS;
  const row = Math.floor(tile / ATLAS_COLUMNS);
  const v0 = row / ATLAS_ROWS + inset / ATLAS_ROWS;
  const v1 = (row + 1) / ATLAS_ROWS - inset / ATLAS_ROWS;
  return { u0, u1, v0, v1 };
}

export function makeGlowSprite(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,236,190,1)');
  grad.addColorStop(0.35, 'rgba(255,190,120,0.65)');
  grad.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export { half };
