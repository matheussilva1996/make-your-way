import * as THREE from 'three';
import { asphaltGrid, sand, snowfield, windows } from '../entities/textures.js';

const GROUND = 4000; // lado do chão (m)
const REACH = 420; // até onde os objetos se espalham em volta da pista
const CLEAR = 13; // folga entre a pista e a borda de um objeto

const flat = (options) => new THREE.MeshLambertMaterial({ flatShading: true, ...options });
const GROUNDS = { snow: [snowfield, 60], sand: [sand, 90], streets: [asphaltGrid, 90] };

// Geometria com uma cor por altura: stops = [[até que parte da altura, cor], …].
function banded(geometry, height, stops) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position } = shape.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i += 3) {
    const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3 / height;
    const color = new THREE.Color(stops.find(([top]) => y <= top)?.[1] ?? stops.at(-1)[1]);
    for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  return shape;
}

const cone = (radius, height, sides, rings) => new THREE.ConeGeometry(radius, height, sides, rings).translate(0, height / 2, 0);
const column = (top, bottom, height, sides, rings) => new THREE.CylinderGeometry(top, bottom, height, sides, rings).translate(0, height / 2, 0);

function tower(width, height) {
  const box = new THREE.BoxGeometry(width, height, width).translate(0, height / 2, 0);
  const { uv, normal } = box.attributes; // uma janela por metro quadrado de textura, e telhado liso
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, 0, 0);
    else uv.setXY(i, uv.getX(i) * (width / 24), uv.getY(i) * (height / 24));
  }
  return box;
}

let kinds;
// O que cada cenário espalha: forma, quantos (na qualidade alta), raio ocupado, e a menor e a maior escala.
const kindsOf = (props) => {
  kinds ??= {
    neve: () => {
      const paint = flat({ vertexColors: true });
      const rock = [[0.5, '#7f8fa8'], [1, '#ffffff']];
      return [
        { shape: banded(cone(62, 95, 7, 4), 95, rock), paint, count: 26, radius: 62, scale: [0.6, 1.35], far: 90 },
        { shape: banded(cone(7, 26, 6, 3), 26, [[0.3, '#2f6b52'], [0.62, '#3f8465'], [1, '#f2f8ff']]), paint, count: 230, radius: 7, scale: [0.7, 1.7] },
      ];
    },
    deserto: () => {
      const paint = flat({ vertexColors: true });
      const strata = [[0.2, '#b4552f'], [0.4, '#d07a43'], [0.6, '#b9592f'], [0.8, '#dd9258'], [1, '#e9ad72']];
      return [
        { shape: banded(column(20, 27, 58, 8, 5), 58, strata), paint, count: 42, radius: 27, scale: [0.6, 1.5] },
        { shape: banded(cone(52, 66, 4, 1), 66, [[1, '#e2b56e']]), paint, count: 5, radius: 52, scale: [0.8, 1.4], far: 60 },
        { shape: banded(new THREE.DodecahedronGeometry(7).translate(0, 3, 0), 10, [[1, '#c9834e']]), paint, count: 110, radius: 7, scale: [0.4, 1.5] },
      ];
    },
    cidade: () => {
      const map = windows();
      const paint = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.55 });
      return [[26, 44, 60], [22, 66, 50], [30, 92, 34], [20, 128, 16]].map(([width, height, count]) => (
        { shape: tower(width, height), paint, count, radius: width * 0.72, scale: [0.85, 1.15], square: true }));
    },
  };
  if (typeof kinds[props] === 'function') kinds[props] = kinds[props]();
  return kinds[props] ?? [];
};

// Sorteio com semente: todos veem os objetos nos mesmos lugares, e eles não pulam quando a pista cresce.
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Chão e objetos em volta da pista. Cada tipo de objeto é um desenho só (InstancedMesh), sem sombra.
export class Scenery {
  #scene;
  #meshes = [];
  #ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND, GROUND).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
  #key;

  constructor(scene) {
    this.#scene = scene;
    this.#ground.visible = false;
    scene.add(this.#ground);
  }

  // amount: parte dos objetos (qualidade gráfica).
  sync(layout, { props, ground }, amount) {
    const key = JSON.stringify([props, amount, layout.segments.map(({ entry }) => [entry.piece, entry.flip, entry.slope])]);
    if (key === this.#key) return;
    this.#key = key;
    for (const mesh of this.#meshes) { mesh.removeFromParent(); mesh.dispose(); }
    this.#meshes = [];
    this.#ground.visible = Boolean(ground);
    if (ground) this.#lay(ground);
    if (!props) return;
    const path = [...layout.segments, layout.finishSegment()].flatMap(({ frames }) => frames.filter((_, i) => i % 5 === 0).map(({ p }) => p));
    const [xs, zs] = [path.map((p) => p.x), path.map((p) => p.z)];
    const area = [Math.min(...xs) - REACH, Math.max(...xs) + REACH, Math.min(...zs) - REACH, Math.max(...zs) + REACH];
    kindsOf(props).forEach((kind, i) => this.#scatter(kind, i, path, area, amount));
  }

  #lay(name) {
    const [texture, size] = GROUNDS[name];
    const map = texture();
    map.repeat.set(GROUND / size, GROUND / size);
    this.#ground.material.map = map;
    this.#ground.material.needsUpdate = true;
  }

  // Divide o mundo em quadrados do mesmo tamanho e sorteia um lugar em cada um, longe da pista.
  #scatter({ shape, paint, count, radius, scale, far = 0, square }, index, path, [x0, x1, z0, z1], amount) {
    const cell = Math.sqrt((REACH * 2) ** 2 / count);
    const matrices = [];
    const helper = new THREE.Object3D();
    for (let cx = Math.floor(x0 / cell); cx * cell < x1; cx++) {
      for (let cz = Math.floor(z0 / cell); cz * cell < z1; cz++) {
        const roll = random(cx * 73856093 ^ cz * 19349663 ^ (index + 1) * 83492791);
        if (roll() > amount) continue;
        const size = scale[0] + roll() * (scale[1] - scale[0]);
        const [x, z] = [(cx + roll()) * cell, (cz + roll()) * cell];
        const free = radius * size + CLEAR + far;
        if (path.some((p) => Math.abs(p.x - x) < free && Math.abs(p.z - z) < free && Math.hypot(p.x - x, p.z - z) < free)) continue;
        helper.position.set(x, 0, z);
        helper.rotation.y = square ? 0 : roll() * Math.PI * 2;
        helper.scale.setScalar(size);
        helper.updateMatrix();
        matrices.push(helper.matrix.clone());
      }
    }
    if (!matrices.length) return;
    const mesh = new THREE.InstancedMesh(shape, paint, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    this.#meshes.push(mesh);
    this.#scene.add(mesh);
  }
}
