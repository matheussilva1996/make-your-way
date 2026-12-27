import * as THREE from 'three';
import { findObject } from '#shared/objects/catalog.js';
import { missileFrame, missilePosition } from '#shared/physics/Hazards.js';
import { basisQuat } from '#shared/math/vec.js';
import { createObject } from '../world/objects.js';
import { glow } from '../entities/textures.js';

const OIL = findObject('oleo');
const ORIGIN = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, half: 6 };

// Mísseis e manchas de óleo que os jogadores soltaram, reaproveitados de um estoque.
export class HazardsView {
  #group = new THREE.Group();
  #missiles = [];
  #spills = [];

  constructor(scene) { scene.add(this.#group); }

  update({ hazards, segments }) {
    this.#fit(this.#missiles, hazards.missiles.length, missileModel);
    hazards.missiles.forEach((missile, i) => {
      const model = this.#missiles[i];
      const frame = missileFrame(segments, missile);
      model.position.copy(missilePosition(segments, missile));
      model.quaternion.copy(basisQuat(frame.right, frame.up, frame.forward));
      model.userData.flame.scale.setScalar(1.5 + Math.random());
    });
    this.#fit(this.#spills, hazards.spills.length, () => createObject(OIL, ORIGIN, 1, 0).group);
    hazards.spills.forEach(({ pose }, i) => {
      this.#spills[i].position.copy(pose.position);
      this.#spills[i].quaternion.copy(pose.rotation);
    });
  }

  #fit(pool, count, create) {
    while (pool.length < count) { const model = create(); pool.push(model); this.#group.add(model); }
    pool.forEach((model, i) => { model.visible = i < count; });
  }

  dispose() { this.#group.removeFromParent(); }
}

function missileModel() {
  const group = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xff3b2e, emissive: 0xff2200, emissiveIntensity: 0.5, roughness: 0.4 });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.5, 12).rotateX(Math.PI / 2), white);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.6, 12).rotateX(-Math.PI / 2), red);
  nose.position.z = -1.05;
  const fins = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.4), red);
  fins.position.z = 0.6;
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.position.z = 1.1;
  group.add(body, nose, fins, fins.clone().rotateZ(Math.PI / 2), flame);
  group.userData.flame = flame;
  return group;
}
