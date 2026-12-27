import * as THREE from 'three';
import { basisQuat } from '#shared/math/vec.js';
import { frameAt } from '#shared/track/frames.js';
import { buildCar, placeholder } from '../entities/CarModels.js';
import { text } from '../entities/textures.js';

// Lugares do pódio: posição para o lado, altura e cor da medalha.
const STEPS = [
  { x: 0, height: 2.3, color: '#ffc928' },
  { x: -3.9, height: 1.5, color: '#d3dae6' },
  { x: 3.9, height: 0.9, color: '#d98a4e' },
];
const CONFETTI = { count: 220, box: [15, 11, 12], colors: ['#ff5a36', '#2f9bff', '#ffc928', '#39c46a', '#c063ff', '#ff6fb5'] };

// Pódio com os carros dos três primeiros, montado em cima da chegada, com confete.
export class Podium {
  #group = new THREE.Group();
  #confetti;
  #flakes = [];
  #helper = new THREE.Object3D();
  #time = 0;
  #gone = false;
  #owned = [];

  // winners: jogadores do primeiro ao terceiro.
  constructor({ stage, track }, layout, winners) {
    Object.assign(this, { stage, track });
    const frame = frameAt(layout.finishSegment().frames, 42);
    this.#group.position.copy(frame.p);
    this.#group.quaternion.copy(basisQuat(frame.right, frame.up, frame.forward)); // a câmera fica em +z
    winners.forEach((player, i) => this.#step(player, i));
    this.#rain(Math.round(CONFETTI.count * stage.drops));
    stage.scene.add(this.#group);
    stage.camera.up.set(0, 1, 0);
  }

  #step({ name, car, color }, place) {
    const { x, height, color: medal } = STEPS[place];
    const block = this.#own(new THREE.Mesh(new THREE.BoxGeometry(3.7, height, 5.4), new THREE.MeshStandardMaterial({ color: medal, roughness: 0.35, metalness: 0.25 })));
    block.position.set(x, height / 2, 0);
    block.castShadow = block.receiveShadow = true;
    const number = this.#own(new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: text(String(place + 1), { size: [128, 128], color: '#10132a', font: 116 }), transparent: true })));
    number.position.set(x, height / 2, 2.72);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: text(name, { background: color, color: '#10132a' }), depthTest: false, transparent: true }));
    label.scale.set(3, 0.75, 1);
    label.position.set(x, height + 2.3, 0);
    const spot = new THREE.Group();
    spot.position.set(x, height, 0);
    spot.rotation.y = Math.PI - 0.4; // de frente para a câmera, um pouco de lado
    spot.add(placeholder(color));
    buildCar(car).then((model) => { if (!this.#gone) { spot.clear(); spot.add(model); } });
    this.#group.add(block, number, label, spot);
  }

  #own(mesh) { this.#owned.push(mesh); return mesh; }

  #rain(count) {
    this.#confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.13), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), count);
    this.#confetti.frustumCulled = false;
    const [w, h, d] = CONFETTI.box;
    for (let i = 0; i < count; i++) {
      this.#flakes.push({ x: (Math.random() - 0.5) * w, y: Math.random() * h, z: (Math.random() - 0.5) * d, fall: 1.2 + Math.random() * 1.6, spin: Math.random() * 6 });
      this.#confetti.setColorAt(i, new THREE.Color(CONFETTI.colors[i % CONFETTI.colors.length]));
    }
    this.#group.add(this.#confetti);
  }

  frame(dt) {
    this.#time += dt;
    this.#flakes.forEach((flake, i) => {
      const y = (((flake.y - this.#time * flake.fall) % CONFETTI.box[1]) + CONFETTI.box[1]) % CONFETTI.box[1];
      this.#helper.position.set(flake.x + Math.sin(this.#time * 2 + flake.spin) * 0.4, y, flake.z);
      this.#helper.rotation.set(this.#time * flake.spin, flake.spin, this.#time * 2);
      this.#helper.updateMatrix();
      this.#confetti.setMatrixAt(i, this.#helper.matrix);
    });
    this.#confetti.instanceMatrix.needsUpdate = true;
    this.track.update(this.#time * 60);
    return this.#film();
  }

  // Câmera de frente, balançando devagar. O painel cobre metade da tela: o pódio fica na outra.
  #film() {
    const { camera } = this.stage;
    const tall = camera.aspect < 1;
    const distance = tall ? 25 : 18;
    const sway = Math.sin(this.#time * 0.35) * 0.22;
    const target = new THREE.Vector3(0, 2, 0);
    const eye = new THREE.Vector3(Math.sin(sway) * distance, tall ? 6 : 4.6, Math.cos(sway) * distance);
    camera.setViewOffset(camera.aspect, 1, tall ? 0 : camera.aspect * 0.25, tall ? 0.24 : 0, camera.aspect, 1); // desloca a imagem
    this.#group.updateMatrixWorld();
    camera.position.copy(this.#group.localToWorld(eye));
    camera.lookAt(this.#group.localToWorld(target));
    if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
    return this.#group.position;
  }

  dispose() {
    this.#gone = true;
    this.stage.camera.clearViewOffset();
    this.#group.removeFromParent();
    for (const { geometry, material } of this.#owned) { geometry.dispose(); material.dispose(); }
    this.#confetti.geometry.dispose();
    this.#confetti.dispose();
  }
}
