import * as THREE from 'three';
import { CAR_BODY } from '#shared/config/physics.js';
import { buildCar, placeholder } from './CarModels.js';
import { glow, text } from './textures.js';

const LABEL_FROM = 9; // metros da câmera a partir dos quais o nome aparece

const bubble = () => new THREE.Mesh(new THREE.SphereGeometry(2.7, 20, 14).scale(0.72, 0.55, 1), new THREE.MeshBasicMaterial({
  color: 0x6fe3ff, transparent: true, opacity: 0.17, blending: THREE.AdditiveBlending, depthWrite: false }));

// Clarão dos faróis no chão: uma mancha de luz desenhada, muito mais leve que uma luz de verdade.
function headlights() {
  const light = new THREE.Mesh(new THREE.PlaneGeometry(6, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: glow(), color: 0xffe9b0, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  light.position.set(0, 0.08 - CAR_BODY.rideHeight, -7.5);
  return light;
}

// Um carro na tela: modelo, nome em cima, chama do turbo, escudo, faróis e pisca-pisca de quem acabou de voltar.
export class CarView {
  group = new THREE.Group();
  #body = new THREE.Group();
  #label;
  #flames = [];
  #gone = false;
  #mine;
  #shield = bubble();
  #lights = null;

  // dark: cenário escuro, com faróis acesos.
  constructor(scene, { name, car, color }, mine, dark = false) {
    this.#body.position.y = -CAR_BODY.rideHeight;
    this.group.add(this.#body);
    this.#show(placeholder(color));
    buildCar(car).then((model) => { if (!this.#gone) this.#show(model); });

    this.#label = new THREE.Sprite(new THREE.SpriteMaterial({ map: text(name, { background: color, color: '#10132a' }), depthTest: false, transparent: true }));
    this.#label.scale.set(2.5, 0.62, 1);
    this.#label.position.y = 1.7;
    this.#mine = mine;
    this.#shield.visible = false;
    this.group.add(this.#label, this.#shield);
    if (dark) this.group.add(this.#lights = headlights());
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
  update({ position, rotation }, { visible, turbo = false, ghost = false, shield = 0, onGround = true }, eye) {
    this.group.visible = visible;
    if (!visible) return;
    this.group.position.copy(position);
    this.group.quaternion.copy(rotation);
    this.#label.visible = !this.#mine && this.group.position.distanceTo(eye) > LABEL_FROM;
    this.#body.visible = !ghost || Math.floor(performance.now() / 90) % 3 > 0;
    this.#shield.visible = shield > 60 || (shield > 0 && Math.floor(shield / 6) % 2 === 0); // pisca no último segundo
    if (this.#lights) this.#lights.visible = onGround;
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
