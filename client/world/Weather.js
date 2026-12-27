import * as THREE from 'three';

const BOX = new THREE.Vector3(56, 34, 56); // caixa em volta da câmera onde a chuva existe (m)
const RAIN = { count: 1500, speed: 34, streak: 0.9, color: 0xcfe2ff, opacity: 0.42 };
const SNOW = { count: 1600, speed: 4.5, color: 0xffffff, opacity: 0.9 };

// A posição sai de uma conta na placa de vídeo (a gota que sai da caixa entra do outro lado): nada por quadro na CPU.
const PLACE = `
  uniform float time, speed;
  uniform vec3 box;
  attribute vec3 seed;
  vec3 place(){ return mod(seed * box - vec3(0.0, speed * time, 0.0) - cameraPosition, box) - box * 0.5 + cameraPosition; }`;
const FRAGMENT = 'uniform vec3 color; uniform float opacity; void main(){ SHAPE gl_FragColor = vec4(color, opacity); }';

// Chuva ou neve caindo em volta da câmera: um desenho só, em qualquer quantidade.
export class Weather {
  #mesh = null;

  constructor(scene) { this.scene = scene; }

  set(kind, amount) {
    this.#mesh?.removeFromParent();
    this.#mesh?.geometry.dispose();
    this.#mesh?.material.dispose();
    this.#mesh = kind ? (kind === 'neve' ? snow(amount) : rain(amount)) : null;
    if (!this.#mesh) return;
    this.#mesh.frustumCulled = false;
    this.scene.add(this.#mesh);
  }

  update() { if (this.#mesh) this.#mesh.material.uniforms.time.value = (performance.now() / 1000) % 3600; }
}

function material({ speed, color, opacity }, vertexShader, shape) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, vertexShader: PLACE + vertexShader, fragmentShader: FRAGMENT.replace('SHAPE', shape),
    uniforms: { time: { value: 0 }, speed: { value: speed }, box: { value: BOX }, color: { value: new THREE.Color(color) }, opacity: { value: opacity } },
  });
}

function geometry(count, copies) {
  const seeds = new Float32Array(count * copies * 3);
  const ends = new Float32Array(count * copies);
  for (let i = 0; i < count; i++) {
    const seed = [Math.random(), Math.random(), Math.random()];
    for (let c = 0; c < copies; c++) { seeds.set(seed, (i * copies + c) * 3); ends[i * copies + c] = c; }
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  result.setAttribute('seed', new THREE.BufferAttribute(seeds, 3));
  result.setAttribute('end', new THREE.BufferAttribute(ends, 1));
  return result;
}

const rain = (amount) => new THREE.LineSegments(geometry(Math.round(RAIN.count * amount), 2), material(RAIN, `
  attribute float end;
  void main(){ vec3 at = place(); at.y += end * ${RAIN.streak.toFixed(2)}; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0); }`, ''));

const snow = (amount) => new THREE.Points(geometry(Math.round(SNOW.count * amount), 1), material(SNOW, `
  void main(){ vec3 at = place(); at.x += sin(time + seed.x * 40.0) * 0.6; vec4 seen = viewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * seen; gl_PointSize = clamp(90.0 / -seen.z, 1.5, 12.0); }`, 'if (length(gl_PointCoord - 0.5) > 0.5) discard;'));
