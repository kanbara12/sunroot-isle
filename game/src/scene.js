// Sky, sun, fog, drifting cloud puffs and the renderer. The island is lit like a
// late afternoon: warm from one side, cool teal shadow from the other.

import { COLORS } from './config.js';
import { makeGlowSprite } from './textures.js';

// The sky is a painted vertical gradient, not a shader: a deep teal zenith
// falling through pale haze into a warm rose horizon.
function makeSkyTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1d5570');
  grad.addColorStop(0.28, '#4b8b9d');
  grad.addColorStop(0.46, '#a9c9bf');
  grad.addColorStop(0.55, '#f6d7ac');
  grad.addColorStop(0.64, '#ffc394');
  grad.addColorStop(0.8, '#f2a07a');
  grad.addColorStop(1.0, '#a25f52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 8, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeCloudTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const puffs = [
    [40, 38, 26], [62, 30, 30], [86, 38, 24], [52, 44, 30], [76, 46, 26],
  ];
  for (const [x, y, r] of puffs) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,243,226,0.95)');
    grad.addColorStop(0.6, 'rgba(255,226,201,0.55)');
    grad.addColorStop(1, 'rgba(255,210,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createView(THREE, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(COLORS.fog, 0.0046);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 600);
  camera.position.set(32, 34, 54);

  const sunDirection = new THREE.Vector3(-0.62, 0.34, -0.5).normalize();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(340, 32, 24),
    new THREE.MeshBasicMaterial({
      map: makeSkyTexture(THREE),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  sky.name = 'sky';
  sky.rotation.y = 0.6;
  scene.add(sky);

  // A low sun with a soft halo, sitting just above the horizon.
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowSprite(THREE),
    color: 0xffd9a0,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  }));
  sunHalo.position.copy(sunDirection).multiplyScalar(260);
  sunHalo.scale.set(120, 120, 1);
  scene.add(sunHalo);

  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowSprite(THREE),
    color: 0xfff4d4,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  }));
  sunCore.position.copy(sunDirection).multiplyScalar(258);
  sunCore.scale.set(34, 34, 1);
  scene.add(sunCore);

  const hemi = new THREE.HemisphereLight(0xffe3c4, 0x3d5f66, 1.6);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffd7a6, 2.05);
  sun.position.set(-38, 62, 26);
  sun.target.position.set(32, 18, 32);
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight(0x8fd0cf, 0.55);
  fill.position.set(48, 20, 52);
  scene.add(fill);

  // A sea of cloud below the isle: in first person it turns the void from a
  // flat backdrop into depth, and on the title screen it sells the float.
  const cloudTexture = makeCloudTexture(THREE);
  const cloudSea = new THREE.Group();
  cloudSea.name = 'cloud-sea';
  for (let i = 0; i < 26; i += 1) {
    const angle = (i / 26) * Math.PI * 2 + (i % 3) * 0.3;
    const radius = 26 + (i % 7) * 16;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      fog: false,
    }));
    sprite.position.set(
      32 + Math.cos(angle) * radius,
      -26 - (i % 5) * 4,
      32 + Math.sin(angle) * radius,
    );
    sprite.scale.set(46 + (i % 6) * 12, 16 + (i % 4) * 5, 1);
    cloudSea.add(sprite);
  }
  scene.add(cloudSea);

  const clouds = [];
  const cloudSeeds = [
    [-46, 46, -30, 26, 11], [30, 54, 60, 34, 13], [84, 42, 10, 22, 9],
    [12, 58, -78, 30, 12], [-70, 38, 54, 24, 10], [58, 62, -46, 20, 8],
  ];
  for (const [x, y, z, sx, sy] of cloudSeeds) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      fog: false,
    }));
    sprite.position.set(x, y, z);
    sprite.scale.set(sx, sy, 1);
    clouds.push({ sprite, baseX: x, speed: 0.35 + (x % 7) * 0.04 });
    scene.add(sprite);
  }

  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const drift = (time) => {
    for (const cloud of clouds) {
      cloud.sprite.position.x = cloud.baseX + Math.sin(time * 0.02 + cloud.baseX) * 12 + time * 0.12;
    }
    sunHalo.position.copy(sunDirection).multiplyScalar(260);
  };

  return { renderer, scene, camera, sun, hemi, sky, drift, resize };
}
