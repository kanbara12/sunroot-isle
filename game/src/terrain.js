// Keeps one mesh per 16 x 16 chunk and rebuilds only the chunks an edit touched.

import { CHUNK_SIZE, WORLD_SIZE, BLOCK, BLOCKS } from './config.js';
import { buildChunk, toGeometry } from './mesher.js';

export class TerrainView {
  constructor(THREE, scene, texture, world) {
    this.THREE = THREE;
    this.scene = scene;
    this.world = world;
    this.chunks = new Map();
    this.group = new THREE.Group();
    this.group.name = 'island';
    scene.add(this.group);

    this.solidMaterial = new THREE.MeshLambertMaterial({
      map: texture,
      vertexColors: true,
    });
    // Plants are unlit on purpose: their crossed planes should read bright and
    // painterly from both sides, never as black silhouettes.
    this.plantMaterial = new THREE.MeshBasicMaterial({
      map: texture,
      vertexColors: true,
      side: THREE.DoubleSide,
      alphaTest: 0.45,
    });

    const highlightGeometry = new THREE.BoxGeometry(1.004, 1.004, 1.004);
    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(highlightGeometry),
      new THREE.LineBasicMaterial({ color: 0xfff0c2, transparent: true, opacity: 0.85, depthTest: true }),
    );
    this.highlight.visible = false;
    this.highlight.renderOrder = 2;
    scene.add(this.highlight);

    this.chunkCountX = Math.ceil(WORLD_SIZE.x / CHUNK_SIZE);
    this.chunkCountZ = Math.ceil(WORLD_SIZE.z / CHUNK_SIZE);
  }

  rebuildAll() {
    for (let cx = 0; cx < this.chunkCountX; cx += 1) {
      for (let cz = 0; cz < this.chunkCountZ; cz += 1) {
        this.rebuild(cx, cz);
      }
    }
    this.world.takeDirtyChunks();
  }

  rebuild(cx, cz) {
    const key = `${cx},${cz}`;
    const old = this.chunks.get(key);
    if (old) {
      this.group.remove(old.solid, old.plants);
      old.solid.geometry.dispose();
      old.plants.geometry.dispose();
    }
    const built = buildChunk(this.world, cx, cz);
    const solidGeometry = toGeometry(this.THREE, built.solid);
    const plantGeometry = toGeometry(this.THREE, built.plants);

    const solid = new this.THREE.Mesh(solidGeometry ?? new this.THREE.BufferGeometry(), this.solidMaterial);
    const plants = new this.THREE.Mesh(plantGeometry ?? new this.THREE.BufferGeometry(), this.plantMaterial);
    solid.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
    plants.position.copy(solid.position);
    solid.frustumCulled = true;
    plants.frustumCulled = true;
    plants.renderOrder = 1;
    this.group.add(solid, plants);
    this.chunks.set(key, { solid, plants });
  }

  flushDirty() {
    const dirty = this.world.takeDirtyChunks();
    for (const key of dirty) {
      const [cx, cz] = key.split(',').map(Number);
      if (cx >= 0 && cz >= 0 && cx < this.chunkCountX && cz < this.chunkCountZ) this.rebuild(cx, cz);
    }
    return dirty.length;
  }

  clear() {
    for (const { solid, plants } of this.chunks.values()) {
      this.group.remove(solid, plants);
      solid.geometry.dispose();
      plants.geometry.dispose();
    }
    this.chunks.clear();
  }

  setHighlight(target) {
    if (!target) {
      this.highlight.visible = false;
      return;
    }
    const id = this.world.get(target.x, target.y, target.z);
    const def = BLOCKS[id];
    const size = def && def.plant ? 0.55 : 1.004;
    this.highlight.scale.setScalar(size);
    this.highlight.position.set(target.x + 0.5, target.y + (def && def.plant ? 0.3 : 0.5), target.z + 0.5);
    this.highlight.visible = id !== BLOCK.AIR;
  }

  // A soft warm halo under each bloom, so the grove reads from far away.
  makeBloomHalo(THREE, position) {
    const geometry = new THREE.PlaneGeometry(2.4, 2.4);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffb35c,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(position);
    this.group.add(mesh);
    return mesh;
  }
}
