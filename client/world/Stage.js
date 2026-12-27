import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { QUALITY } from './quality.js';
import { Scenery } from './Scenery.js';
import { createSky } from './sky.js';
import { THEMES } from './themes.js';
import { Weather } from './Weather.js';

const LIGHT = new THREE.Vector3(38, 70, 26); // direção do sol em relação ao que a câmera segue
const SHADOW = 48; // meia largura da área com sombra (m)
const GLOOM = new THREE.Color('#5c6b80'); // cinza do tempo fechado
// Aparelho lento: a nitidez cai aos poucos até o jogo andar liso.
const PACE = { window: 90, slow: 1 / 42, step: 0.82, min: 0.5, gain: 0.93 }; // quadros medidos, s por quadro, …

// Cena, câmera, luz e desenho, com o cenário, o tempo e a qualidade gráfica escolhidos.
export class Stage {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, 1, 0.2, 1400);
  theme = THEMES.mar;
  #renderer;
  #composer = null; // só na qualidade alta (brilho)
  #canvas;
  #quality = QUALITY.media;
  #sun = new THREE.DirectionalLight();
  #fill = new THREE.HemisphereLight();
  #sky = createSky(LIGHT);
  #weather = new Weather(this.scene);
  #scenery = new Scenery(this.scene);
  #layout = null;
  #wet = false;
  #sharpness = 1; // parte da nitidez da qualidade que está em uso
  #pace = { frames: 0, time: 0, before: 0, done: false };

  constructor(canvas) {
    this.#canvas = canvas;
    this.#renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.#renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(this.#renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.fog = new THREE.Fog(0xffffff, 220, 900);
    this.#setupSun();
    this.scene.add(this.#sky, this.#sun, this.#sun.target, this.#fill);
    this.#paint();
    new ResizeObserver(() => this.#resize()).observe(canvas);
    this.#resize();
  }

  get drops() { return this.#quality.drops; }

  setQuality(id) {
    this.#quality = QUALITY[id] ?? QUALITY.media;
    const { shadow, clouds, bloom } = this.#quality;
    this.#sun.castShadow = shadow > 0;
    if (shadow) this.#sun.shadow.mapSize.set(shadow, shadow);
    this.#sun.shadow.map?.dispose();
    this.#sun.shadow.map = null;
    const { material } = this.#sky;
    if (clouds) material.defines.CLOUDS = 1; else delete material.defines.CLOUDS;
    material.needsUpdate = true;
    if (bloom) this.#loadBloom();
    this.#sharpness = 1;
    this.#pace = { frames: 0, time: 0, before: 0, done: false };
    this.#paint();
    this.#dress();
    this.#resize();
  }

  // O brilho vem num arquivo à parte: quem joga na baixa ou na média nem baixa.
  async #loadBloom() {
    if (this.#composer) return;
    const { createComposer } = await import('./bloom.js');
    this.#composer ??= createComposer(this.#renderer, this.scene, this.camera);
    this.#resize();
  }

  // layout: a pista, para o cenário não nascer em cima dela.
  setScene(id, wet, layout) {
    this.#layout = layout;
    const theme = THEMES[id] ?? THEMES.mar;
    if (theme !== this.theme || wet !== this.#wet) {
      this.theme = theme;
      this.#wet = wet;
      this.#paint();
    }
    this.#dress();
  }

  #dress() { if (this.#layout) this.#scenery.sync(this.#layout, this.theme, this.#quality.scenery); }

  // Cores do céu, luz e névoa. Molhado: tudo mais cinza e mais fechado.
  #paint() {
    const { theme } = this;
    const gloom = this.#wet ? 0.55 : 0;
    const { uniforms } = this.#sky.material;
    const dim = GLOOM.clone().multiplyScalar(theme.dark ? 0.3 : 1);
    for (const key of ['top', 'horizon', 'low', 'cloud']) uniforms[key].value.set(theme[key]).multiplyScalar(theme.bright ?? 1).lerp(dim, gloom);
    uniforms.sun.value.set(theme.sun);
    uniforms.clouds.value = theme.clouds;
    uniforms.stars.value = theme.stars;
    uniforms.gloom.value = this.#wet ? 0.8 : 0;
    this.#sun.color.set(theme.sun);
    this.#sun.intensity = theme.sunPower * (this.#wet ? 0.5 : 1);
    this.#fill.color.set(theme.sky);
    this.#fill.groundColor.set(theme.soil);
    this.#fill.intensity = theme.fill;
    this.scene.environmentIntensity = theme.env;
    this.scene.fog.color.copy(uniforms.horizon.value);
    [this.scene.fog.near, this.scene.fog.far] = theme.fog.map((d) => d * (this.#wet ? 0.7 : 1));
    this.#weather.set(this.#wet && (theme.props === 'neve' ? 'neve' : 'chuva'), this.#quality.drops);
  }

  #setupSun() {
    const { shadow } = this.#sun;
    this.#sun.castShadow = true;
    shadow.mapSize.set(1024, 1024);
    Object.assign(shadow.camera, { left: -SHADOW, right: SHADOW, top: SHADOW, bottom: -SHADOW, near: 1, far: 190 });
    shadow.bias = -0.0004;
    shadow.normalBias = 0.05;
  }

  #resize() {
    const { clientWidth: width, clientHeight: height } = this.#canvas;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio, this.#quality.pixelRatio) * this.#sharpness;
    this.#renderer.setPixelRatio(ratio);
    this.#renderer.setSize(width, height, false);
    this.#composer?.setPixelRatio(ratio);
    this.#composer?.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  // Mede blocos de quadros e baixa a nitidez se estiver lento. Se baixar não adiantou (o limite é outro, como a
  // economia de bateria), desfaz e para de tentar.
  #adapt(elapsed) {
    const pace = this.#pace;
    if (pace.done || elapsed > 0.25) return; // engasgo isolado (carregando, aba escondida) não conta
    pace.time += elapsed;
    if (++pace.frames < PACE.window) return;
    const average = pace.time / pace.frames;
    pace.frames = pace.time = 0;
    if (pace.before && average > pace.before * PACE.gain) {
      this.#sharpness = Math.min(1, this.#sharpness / PACE.step);
      pace.done = true;
    } else if (average > PACE.slow && this.#sharpness > PACE.min) {
      this.#sharpness *= PACE.step;
      pace.before = average;
    } else { pace.before = 0; return; }
    this.#resize();
  }

  // Chama callback(segundos) a cada quadro e desenha. O callback devolve o ponto que a sombra acompanha.
  loop(callback) {
    let last = performance.now();
    this.#renderer.setAnimationLoop((now) => {
      const elapsed = Math.max(0, now - last) / 1000;
      last = now;
      this.#adapt(elapsed);
      const focus = callback(Math.min(0.1, elapsed));
      if (focus) {
        this.#sun.target.position.copy(focus);
        this.#sun.position.copy(focus).add(LIGHT);
      }
      this.#sky.position.copy(this.camera.position);
      this.#weather.update();
      if (this.#quality.bloom && this.#composer) this.#composer.render();
      else this.#renderer.render(this.scene, this.camera);
    });
  }
}
