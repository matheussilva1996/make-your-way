import * as THREE from 'three';
import { Fireball } from './Fireball.js';

const WAVE_LIFE = 0.5;

// Explosões e ondas de choque, reaproveitadas de um pequeno estoque.
export class Effects {
  #fireballs;
  #waves;
  #next = 0;

  constructor(scene) {
    this.#fireballs = Array.from({ length: 5 }, () => new Fireball(scene));
    const ring = new THREE.TorusGeometry(1, 0.12, 8, 48).rotateX(Math.PI / 2);
    this.#waves = Array.from({ length: 4 }, () => {
      const mesh = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, depthWrite: false }));
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, age: WAVE_LIFE };
    });
  }

  explode(position) {
    const fireball = this.#fireballs[this.#next++ % this.#fireballs.length];
    fireball.group.position.copy(position);
    fireball.start();
  }

  shockwave(position) {
    const wave = this.#waves.find(({ age }) => age >= WAVE_LIFE) ?? this.#waves[0];
    wave.age = 0;
    wave.mesh.position.copy(position);
    wave.mesh.visible = true;
  }

  dispose() {
    for (const { group } of this.#fireballs) group.removeFromParent();
    for (const { mesh } of this.#waves) mesh.removeFromParent();
  }

  update(dt) {
    for (const fireball of this.#fireballs) fireball.update(dt);
    for (const wave of this.#waves) {
      if (wave.age >= WAVE_LIFE) continue;
      wave.age += dt;
      const t = Math.min(1, wave.age / WAVE_LIFE);
      wave.mesh.scale.setScalar(2 + 13 * Math.sqrt(t));
      wave.mesh.material.opacity = 1 - t;
      wave.mesh.visible = t < 1;
    }
  }
}
