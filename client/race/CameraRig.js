import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
// Distância atrás, altura e para onde olha (à frente e acima do carro)
const VIEWS = [
  { name: 'Perseguição', back: 8.2, height: 3.3, ahead: 9, lift: 1.1, stiff: 9 },
  { name: 'Aérea', back: 19, height: 21, ahead: 9, lift: 0, stiff: 4 },
];

// Câmera da corrida: segue o carro por trás e acompanha a pista quando ela vira de cabeça para baixo.
export class CameraRig {
  #view = 0;
  #forward = new THREE.Vector3(0, 0, -1);
  #up = new THREE.Vector3(0, 1, 0);
  #speed = 0;
  #fresh = true;
  #goal = new THREE.Vector3();
  #aim = new THREE.Vector3();
  #shake = 0;

  constructor(camera) { this.camera = camera; }

  next() {
    this.#view = (this.#view + 1) % VIEWS.length;
    return VIEWS[this.#view].name;
  }

  cut() { this.#fresh = true; } // próximo quadro sem suavizar
  shake(amount) { this.#shake = Math.max(this.#shake, amount); }

  // frame: quadro da pista mais perto do carro, para o rumo e para o loop.
  update(dt, { position, rotation }, velocity, frame, onTrack) {
    const view = VIEWS[this.#view];
    const speed = Math.hypot(velocity.x, velocity.y, velocity.z);
    const up = frame.guide && onTrack && this.#view === 0 ? this.#goal.copy(frame.up) : UP;
    this.#up.lerp(up, this.#fresh ? 1 : 1 - Math.exp(-dt * 7)).normalize();

    // rumo: metade para onde o carro aponta, metade para onde a pista vai; batendo ou rodando, a câmera não gira junto
    const heading = this.#aim.set(0, 0, -1).applyQuaternion(rotation);
    if (heading.dot(frame.forward) < 0.2 || this.#view === 1) heading.copy(frame.forward);
    else heading.add(frame.forward).normalize();
    heading.addScaledVector(this.#up, -heading.dot(this.#up)).normalize();
    this.#forward.lerp(heading, this.#fresh ? 1 : 1 - Math.exp(-dt * view.stiff)).normalize();

    this.#speed += (speed - this.#speed) * (this.#fresh ? 1 : 1 - Math.exp(-dt * 4));
    this.#shake *= Math.exp(-dt * 6);
    const jitter = () => (Math.random() - 0.5) * this.#shake;
    const { camera } = this;
    camera.position.copy(position).addScaledVector(this.#forward, -view.back - this.#speed * 0.03).addScaledVector(this.#up, view.height);
    camera.position.x += jitter(); camera.position.y += jitter();
    camera.up.copy(this.#up);
    camera.lookAt(this.#aim.copy(position).addScaledVector(this.#forward, view.ahead).addScaledVector(this.#up, view.lift));
    const fov = (camera.aspect < 1 ? 76 : 60) + Math.max(0, this.#speed - 22) * 0.5;
    if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    this.#fresh = false;
  }
}
