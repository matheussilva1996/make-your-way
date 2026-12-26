import * as THREE from 'three';
import { CAR_BODY } from '#shared/config/physics.js';
import { buildCar, placeholder } from './CarModels.js';
import { glow, text } from './textures.js';

const LABEL_FROM = 9; // metros da câmera a partir dos quais o nome aparece

// Um carro na tela: modelo, nome em cima, chama do turbo e pisca-pisca de quem acabou de voltar.
export class CarView {
  group = new THREE.Group();
  #body = new THREE.Group();
  #label;
  #flames = [];
  #gone = false;
  #mine;

  constructor(scene, { name, car, color }, mine) {
    this.#body.position.y = -CAR_BODY.rideHeight;
    this.group.add(this.#body);
    this.#show(placeholder(color));
    buildCar(car).then((model) => { if (!this.#gone) this.#show(model); });

    this.#label = new THREE.Sprite(new THREE.SpriteMaterial({ map: text(name, { background: color, color: '#10132a' }), depthTest: false, transparent: true }));
    this.#label.scale.set(2.5, 0.62, 1);
    this.#label.position.y = 1.7;
    this.#mine = mine;
    this.group.add(this.#label);
    for (const x of [-0.4, 0.4]) {
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0x59b8ff, blending: THREE.AdditiveBlending, depthWrite: false }));
      flame.position.set(x, -0.2, 2.5);
      flame.visible = false;
      this.#flames.push(flame);
      this.group.add(flame);
    }
    scene.add(this.group);
  }

  #show(model) {
    this.#body.clear();
    this.#body.add(model);
  }

  // eye: posição da câmera; colado nela o nome taparia a tela.
  update({ position, rotation }, { visible, turbo, ghost }, eye) {
    this.group.visible = visible;
    if (!visible) return;
    this.group.position.copy(position);
    this.group.quaternion.copy(rotation);
    this.#label.visible = !this.#mine && this.group.position.distanceTo(eye) > LABEL_FROM;
    this.#body.visible = !ghost || Math.floor(performance.now() / 90) % 3 > 0;
    for (const flame of this.#flames) {
      flame.visible = turbo;
      if (turbo) flame.scale.setScalar(1 + Math.random() * 0.9);
    }
  }

  dispose() {
    this.#gone = true;
    this.group.removeFromParent();
  }
}
