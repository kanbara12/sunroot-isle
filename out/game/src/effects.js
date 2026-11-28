// Pixel debris, bloom sparks and a short camera shake. One pooled THREE.Points
// system, so hundreds of bits of falling island cost almost nothing.

import { COLORS } from './config.js';

const MAX = 700;

function makeDotTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class Effects {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.scene = scene;
    this.cursor = 0;
    this.shake = 0;
    this.positions = new Float32Array(MAX * 3).fill(-9999);
    this.colors = new Float32Array(MAX * 3);
    this.velocities = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.maxLife = new Float32Array(MAX);
    this.gravity = new Float32Array(MAX);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(32, 20, 32), 200);
    const material = new THREE.PointsMaterial({
      size: 0.3,
      map: makeDotTexture(THREE),
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      alphaTest: 0.08,
      sizeAttenuation: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    scene.add(this.points);

    // Chunky, tumbling blocks for the rim collapse: dust alone reads as smoke.
    this.blockDebris = [];
    const boxGeometry = new THREE.BoxGeometry(0.62, 0.62, 0.62);
    for (let i = 0; i < 60; i += 1) {
      const mesh = new THREE.Mesh(
        boxGeometry,
        new THREE.MeshLambertMaterial({ color: 0x84543a }),
      );
      mesh.visible = false;
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      scene.add(mesh);
      this.blockDebris.push({
        mesh,
        velocity: { x: 0, y: 0, z: 0 },
        spin: { x: 0, y: 0, z: 0 },
        life: 0,
      });
    }
    this.blockCursor = 0;
  }

  spawnBlockDebris(x, y, z, color) {
    let slot = this.blockDebris.find((entry) => entry.life <= 0);
    if (!slot) {
      slot = this.blockDebris[this.blockCursor];
      this.blockCursor = (this.blockCursor + 1) % this.blockDebris.length;
    }
    slot.mesh.visible = true;
    slot.mesh.position.set(x, y, z);
    slot.mesh.material.color.setHex(color);
    slot.mesh.scale.set(0.6 + Math.random() * 0.9, 0.6 + Math.random() * 0.9, 0.6 + Math.random() * 0.9);
    slot.velocity = {
      x: (Math.random() - 0.5) * 2.4,
      y: -1 - Math.random() * 2,
      z: (Math.random() - 0.5) * 2.4,
    };
    slot.spin = {
      x: (Math.random() - 0.5) * 6,
      y: (Math.random() - 0.5) * 6,
      z: (Math.random() - 0.5) * 6,
    };
    slot.life = 2.6;
  }

  updateBlockDebris(dt) {
    for (const slot of this.blockDebris) {
      if (slot.life <= 0) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.mesh.visible = false;
        continue;
      }
      slot.velocity.y -= 18 * dt;
      slot.mesh.position.x += slot.velocity.x * dt;
      slot.mesh.position.y += slot.velocity.y * dt;
      slot.mesh.position.z += slot.velocity.z * dt;
      slot.mesh.rotation.x += slot.spin.x * dt;
      slot.mesh.rotation.y += slot.spin.y * dt;
      slot.mesh.rotation.z += slot.spin.z * dt;
      if (slot.mesh.position.y < -35) {
        slot.life = 0;
        slot.mesh.visible = false;
      }
    }
  }

  spawn(x, y, z, color, spread = 0.35, up = 2.2, gravity = 16, life = 0.9) {
    const index = this.cursor;
    this.cursor = (this.cursor + 1) % MAX;
    this.positions[index * 3] = x;
    this.positions[index * 3 + 1] = y;
    this.positions[index * 3 + 2] = z;
    this.velocities[index * 3] = (Math.random() - 0.5) * spread * 6;
    this.velocities[index * 3 + 1] = Math.random() * up;
    this.velocities[index * 3 + 2] = (Math.random() - 0.5) * spread * 6;
    const c = typeof color === 'number' ? new this.THREE.Color(color) : color instanceof Object ? color : { r: 1, g: 1, b: 1 };
    this.colors[index * 3] = c.r;
    this.colors[index * 3 + 1] = c.g;
    this.colors[index * 3 + 2] = c.b;
    this.life[index] = life;
    this.maxLife[index] = life;
    this.gravity[index] = gravity;
  }

  burst(position, color, count = 12, spread = 0.35, up = 2.6) {
    for (let i = 0; i < count; i += 1) {
      this.spawn(
        position.x + (Math.random() - 0.5) * 0.7,
        position.y + (Math.random() - 0.5) * 0.7,
        position.z + (Math.random() - 0.5) * 0.7,
        color,
        spread,
        up,
        15,
        0.7 + Math.random() * 0.5,
      );
    }
  }

  bloomSpark(position) {
    const colors = [
      new this.THREE.Color(0xffd27a),
      new this.THREE.Color(0xff9b5e),
      new this.THREE.Color(0xfff3c7),
    ];
    for (let i = 0; i < 22; i += 1) {
      this.spawn(
        position.x + (Math.random() - 0.5) * 0.6,
        position.y + Math.random() * 1.2,
        position.z + (Math.random() - 0.5) * 0.6,
        colors[i % colors.length],
        0.5,
        3.2,
        -1.2,
        1.1 + Math.random() * 0.5,
      );
    }
  }

  dust(position) {
    this.burst(position, new this.THREE.Color(0xd8bb9a), 6, 0.5, 1.4);
  }

  addShake(amount) {
    this.shake = Math.min(0.55, this.shake + amount);
  }

  update(dt) {
    const positions = this.positions;
    for (let i = 0; i < MAX; i += 1) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        positions[i * 3 + 1] = -9999;
        continue;
      }
      this.velocities[i * 3 + 1] -= this.gravity[i] * dt;
      positions[i * 3] += this.velocities[i * 3] * dt;
      positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    this.updateBlockDebris(dt);
    this.shake = Math.max(0, this.shake - dt * 1.6);
  }

  clear() {
    this.positions.fill(-9999);
    this.life.fill(0);
    this.points.geometry.attributes.position.needsUpdate = true;
    for (const slot of this.blockDebris) {
      slot.life = 0;
      slot.mesh.visible = false;
    }
  }
}

export { COLORS };
