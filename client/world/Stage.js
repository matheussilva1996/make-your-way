import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSky } from './sky.js';

const LIGHT = new THREE.Vector3(38, 70, 26); // direção do sol em relação ao que a câmera segue
const SHADOW = 48; // meia largura da área com sombra (m)

// Cena, câmera, luz e desenho. Um cenário só: céu, mar e a pista no alto.
export class Stage {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, 1, 0.2, 1400);
  #renderer;
  #sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  #sky;

  constructor(canvas) {
    const touch = matchMedia('(pointer: coarse)').matches;
    this.#renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, touch ? 1.5 : 2));
    this.#renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(this.#renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    this.scene.fog = new THREE.Fog(0xbfe3f7, 220, 900);
    this.#sky = createSky();
    this.#setupSun(touch ? 1024 : 2048);
    this.scene.add(this.#sky, this.#sun, this.#sun.target, new THREE.HemisphereLight(0xcfeaff, 0x5f6f8f, 1.3));
    new ResizeObserver(() => this.#resize(canvas)).observe(canvas);
    this.#resize(canvas);
  }

  #setupSun(size) {
    const { shadow } = this.#sun;
    this.#sun.castShadow = true;
    shadow.mapSize.set(size, size);
    Object.assign(shadow.camera, { left: -SHADOW, right: SHADOW, top: SHADOW, bottom: -SHADOW, near: 1, far: 190 });
    shadow.bias = -0.0004;
    shadow.normalBias = 0.05;
  }

  #resize({ clientWidth: width, clientHeight: height }) {
    if (!width || !height) return;
    this.#renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  // Chama callback(segundos) a cada quadro e desenha. O callback devolve o ponto que a sombra acompanha.
  loop(callback) {
    let last = performance.now();
    this.#renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      const focus = callback(dt);
      if (focus) {
        this.#sun.target.position.copy(focus);
        this.#sun.position.copy(focus).add(LIGHT);
      }
      this.#sky.position.copy(this.camera.position);
      this.#renderer.render(this.scene, this.camera);
    });
  }
}
