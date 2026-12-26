import * as THREE from 'three';
import { glow } from './textures.js';

const LIFE = 0.9; // s
const PUFFS = 6;
const SPARKS = 12;
const GRAVITY = 12;
const random = (min, max) => min + Math.random() * (max - min);

let kit;
const parts = () => {
  kit ??= { map: glow(), spark: new THREE.BoxGeometry(0.1, 0.1, 0.32) };
  return kit;
};

// Explosão de um carro destruído: clarão, bolas de fogo que crescem e somem, e estilhaços em brasa. Reaproveitável.
// Sem luz de verdade, que faria o Three.js recompilar os materiais (como no fogo do nitro).
export class Fireball {
  group = new THREE.Group();
  #puffs;
  #sparks;
  #ember;
  #age = LIFE;

  constructor(scene) {
    const { map, spark } = parts();
    this.#puffs = Array.from({ length: PUFFS }, () => {
      const material = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      return { sprite: new THREE.Sprite(material), size: 1, rise: 1 };
    });
    this.#ember = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.5, 0.3), transparent: true, fog: false });
    this.#sparks = Array.from({ length: SPARKS }, () => ({ mesh: new THREE.Mesh(spark, this.#ember), v: new THREE.Vector3() }));
    this.group.add(...this.#puffs.map((p) => p.sprite), ...this.#sparks.map((s) => s.mesh));
    this.group.visible = false;
    scene.add(this.group);
  }

  get busy() { return this.#age < LIFE; }

  start() {
    this.#age = 0;
    this.group.visible = true;
    this.#puffs.forEach((puff, i) => {
      puff.size = i ? random(1.6, 2.8) : 5; // o primeiro é o clarão
      puff.rise = random(0.6, 2.4);
      puff.sprite.position.set(i ? random(-1, 1) : 0, random(0.3, 1.2), i ? random(-1.4, 1.4) : 0);
    });
    for (const { mesh, v } of this.#sparks) {
      mesh.position.set(0, 0.7, 0);
      v.set(random(-9, 9), random(2, 9), random(-9, 5));
    }
    this.update(0);
  }

  update(dt) {
    if (!this.busy) return;
    this.#age += dt;
    const t = Math.min(1, this.#age / LIFE);
    this.#puffs.forEach(({ sprite, size, rise }, i) => {
      const life = i ? t : Math.min(1, t * 3.5);
      const fade = (1 - life) ** 1.5;
      sprite.material.color.setRGB(3 * fade, (1.5 - life) * fade, 0.35 * fade * fade); // de amarelo a vermelho
      sprite.scale.setScalar(size * (0.35 + 0.65 * Math.sqrt(life)));
      sprite.position.y += rise * dt;
    });
    this.#ember.opacity = 1 - t;
    for (const { mesh, v } of this.#sparks) {
      v.y -= GRAVITY * dt;
      mesh.position.addScaledVector(v, dt);
      if (mesh.position.y < 0.05) { mesh.position.y = 0.05; v.y *= -0.4; }
      mesh.rotation.x += 9 * dt;
      mesh.rotation.y += 7 * dt;
    }
    if (!this.busy) this.group.visible = false;
  }

  stop() {
    this.#age = LIFE;
    this.group.visible = false;
  }
}
