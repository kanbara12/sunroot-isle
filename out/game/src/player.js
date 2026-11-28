// A first-person body the island can push back on: axis-by-axis AABB collision,
// gravity, a jump with a little coyote time, and a camera that bobs as you walk.

import { GAME, WORLD_SIZE, BLOCK } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Player {
  constructor(world) {
    this.world = world;
    this.position = { x: 31.5, y: 26, z: 40.5 };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = Math.PI;
    this.pitch = -0.08;
    this.onGround = false;
    this.coyote = 0;
    this.bobTime = 0;
    this.stepPhase = 0;
  }

  spawnAt(x, z, faceYaw = Math.PI) {
    const top = this.world.topY(Math.floor(x), Math.floor(z));
    this.position = { x: x + 0.5, y: (top < 0 ? 22 : top) + 1.05, z: z + 0.5 };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = faceYaw;
    this.pitch = -0.05;
    this.onGround = false;
  }

  eye() {
    const bob = this.onGround ? Math.sin(this.bobTime * 9.5) * Math.min(0.055, this.bobTime > 0 ? 0.04 : 0) : 0;
    return {
      x: this.position.x,
      y: this.position.y + GAME.eyeHeight + bob,
      z: this.position.z,
    };
  }

  lookDirection() {
    const cosPitch = Math.cos(this.pitch);
    return {
      x: -Math.sin(this.yaw) * cosPitch,
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * cosPitch,
    };
  }

  intersectsSolid(x, y, z) {
    const hw = GAME.playerHalfWidth;
    const minX = Math.floor(x - hw);
    const maxX = Math.floor(x + hw - 1e-6);
    const minY = Math.floor(y + 0.001);
    const maxY = Math.floor(y + GAME.playerHeight - 0.001);
    const minZ = Math.floor(z - hw);
    const maxZ = Math.floor(z + hw - 1e-6);
    for (let bx = minX; bx <= maxX; bx += 1) {
      for (let by = minY; by <= maxY; by += 1) {
        for (let bz = minZ; bz <= maxZ; bz += 1) {
          if (this.world.isSolid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  update(dt, input) {
    const forward = (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0)
      - (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0);
    const strafe = (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0)
      - (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0);
    const speed = input.isDown('ShiftLeft') || input.isDown('ShiftRight') ? GAME.sprintSpeed : GAME.walkSpeed;

    let wishX = 0;
    let wishZ = 0;
    if (forward !== 0 || strafe !== 0) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      wishX = (-sin * forward + cos * strafe);
      wishZ = (-cos * forward - sin * strafe);
      const len = Math.hypot(wishX, wishZ) || 1;
      wishX = (wishX / len) * speed;
      wishZ = (wishZ / len) * speed;
    }

    const accel = this.onGround ? 16 : 6;
    const damping = Math.pow(0.0018, dt);
    this.velocity.x = wishX + (this.velocity.x - wishX) * (wishX === 0 ? damping : Math.max(0, 1 - accel * dt));
    this.velocity.z = wishZ + (this.velocity.z - wishZ) * (wishX === 0 ? damping : Math.max(0, 1 - accel * dt));

    this.coyote = Math.max(0, this.coyote - dt);
    if (this.onGround) this.coyote = 0.12;
    if (input.consumeJump() && this.coyote > 0) {
      this.velocity.y = GAME.jumpSpeed;
      this.onGround = false;
      this.coyote = 0;
    }

    this.velocity.y -= GAME.gravity * dt;
    if (this.velocity.y < -45) this.velocity.y = -45;

    const moveX = this.velocity.x * dt;
    const moveY = this.velocity.y * dt;
    const moveZ = this.velocity.z * dt;
    this.onGround = false;

    this.position.x += moveX;
    if (this.intersectsSolid(this.position.x, this.position.y, this.position.z)) {
      this.position.x -= moveX;
      this.velocity.x = 0;
    }
    this.position.z += moveZ;
    if (this.intersectsSolid(this.position.x, this.position.y, this.position.z)) {
      this.position.z -= moveZ;
      this.velocity.z = 0;
    }
    this.position.y += moveY;
    if (this.intersectsSolid(this.position.x, this.position.y, this.position.z)) {
      this.position.y -= moveY;
      if (moveY < 0) {
        this.onGround = true;
        this.velocity.y = 0;
      } else {
        this.velocity.y = 0;
      }
    }

    // Standing exactly on a surface counts as ground even without a downward step.
    if (!this.onGround && this.velocity.y <= 0 && this.intersectsSolid(this.position.x, this.position.y - 0.02, this.position.z)) {
      this.onGround = true;
      this.velocity.y = 0;
    }

    const horizontalSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.onGround && horizontalSpeed > 0.6) {
      this.bobTime += dt * Math.min(1.5, horizontalSpeed / GAME.walkSpeed);
    } else {
      this.bobTime += dt * 0.15;
    }

    this.position.y = Math.min(this.position.y, WORLD_SIZE.y + 20);
  }

  clampLook() {
    this.pitch = clamp(this.pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
  }

  insideBlock() {
    return this.intersectsSolid(this.position.x, this.position.y + 0.2, this.position.z);
  }

  currentBlock() {
    return this.world.get(
      Math.floor(this.position.x),
      Math.floor(this.position.y + 0.5),
      Math.floor(this.position.z),
    );
  }
}

export { clamp };
