import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const TAP = 7; // pixels: arrastar mais que isso gira a câmera em vez de tocar na pista

// Câmera da montagem: gira com o dedo ou o mouse em volta do ponto de interesse. onTap recebe a posição do toque.
export class OrbitRig {
  onTap = () => {};
  #controls;
  #target = new THREE.Vector3();
  #position = new THREE.Vector3();
  #moving = 0; // segundos que faltam da viagem até o próximo ponto
  #abort = new AbortController();

  constructor(camera, canvas) {
    this.camera = camera;
    camera.up.set(0, 1, 0);
    camera.fov = 55;
    camera.updateProjectionMatrix();
    this.#controls = new OrbitControls(camera, canvas);
    Object.assign(this.#controls, { enableDamping: true, maxPolarAngle: 1.5, minDistance: 12, maxDistance: 320 });
    let start = null;
    const { signal } = this.#abort;
    canvas.addEventListener('pointerdown', (e) => { start = [e.clientX, e.clientY]; this.#moving = 0; }, { signal });
    canvas.addEventListener('pointerup', (e) => {
      if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < TAP) this.onTap(e);
      start = null;
    }, { signal });
    canvas.addEventListener('wheel', () => { this.#moving = 0; }, { signal, passive: true });
  }

  // Viaja até enxergar um ponto de certa distância. from: direção de onde olhar.
  look(target, distance, from, jump = false) {
    this.#target.copy(target);
    this.#position.copy(target).addScaledVector(from.clone().normalize(), distance * (this.camera.aspect < 1 ? 1.5 : 1));
    this.#moving = jump ? 0 : 1.2;
    if (!jump) return;
    this.camera.position.copy(this.#position);
    this.#controls.target.copy(this.#target);
  }

  update(dt) {
    if (this.#moving > 0) {
      this.#moving -= dt;
      const k = 1 - Math.exp(-dt * 5);
      this.camera.position.lerp(this.#position, k);
      this.#controls.target.lerp(this.#target, k);
    }
    this.#controls.update();
    return this.#controls.target;
  }

  dispose() {
    this.#abort.abort();
    this.#controls.dispose();
  }
}
