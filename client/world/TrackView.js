import * as THREE from 'three';
import { segmentMeshes } from '#shared/track/geometry.js';
import { basisQuat } from '#shared/math/vec.js';
import { onFrame } from '#shared/track/frames.js';
import { objectPose } from '#shared/objects/placement.js';
import { phaseOf, trafficPose } from '#shared/objects/motion.js';
import { findObject } from '#shared/objects/catalog.js';
import { createObject } from './objects.js';
import { chevrons, checker, deck, text } from '../entities/textures.js';

const NEUTRAL = '#e9edf7'; // largada e chegada
// Cor que a mureta emite; a branca (largada e chegada) quase nada, senão ofusca.
const neonOf = (color, neon) => new THREE.Color(color).multiplyScalar(color === NEUTRAL ? neon * 0.15 : neon);
const deckMaterial = () => {
  const map = deck().clone();
  map.repeat.set(1 / 12, 1 / 12);
  map.offset.set(0.5, 0);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide });
};
const turboMaterial = () => {
  const map = chevrons().clone();
  return new THREE.MeshStandardMaterial({ map, emissive: 0xff8a00, emissiveMap: map, emissiveIntensity: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
};

export function toGeometry({ positions, uvs, indices }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

// A pista na tela. sync() só constrói o que mudou, então dá para chamar a cada escolha dos jogadores.
export class TrackView {
  group = new THREE.Group();
  decks = []; // pisos, para achar onde o jogador tocou: uv = (x, distância), userData.segment = índice
  #segments = []; // { key, group, objects }
  #deck = deckMaterial();
  #turbo = turboMaterial();
  #materials = new Map();
  #look = { wet: false, neon: 0 };

  constructor(scene) { scene.add(this.group); }

  // colors: dono -> cor. finish: mostra também a plataforma de chegada.
  sync(layout, colors, finish = false) {
    const list = finish ? [...layout.segments, layout.finishSegment()] : layout.segments;
    list.forEach((segment, index) => {
      const key = layout.walls + JSON.stringify(segment.entry);
      if (this.#segments[index]?.key === key) return;
      this.#remove(index);
      this.#segments[index] = { key, ...this.#build(segment, index, colors[segment.entry.owner] ?? NEUTRAL, index === layout.count && finish) };
      this.group.add(this.#segments[index].group);
    });
    for (let i = this.#segments.length - 1; i >= list.length; i--) this.#remove(i);
    this.#segments.length = list.length;
    this.decks = this.#segments.map(({ deck: mesh }) => mesh);
  }

  // Pista molhada (escura e brilhante) e muretas de neon nos cenários escuros.
  setLook({ wet, neon = 0 }) {
    if (wet === this.#look.wet && neon === this.#look.neon) return;
    this.#look = { wet, neon };
    this.#deck.color.set(wet ? 0x8d95ad : 0xffffff);
    this.#deck.roughness = wet ? 0.46 : 0.85;
    for (const [color, material] of this.#materials) material.emissive.copy(neonOf(color, neon));
  }

  update(tick) {
    this.#turbo.map.offset.y = -((performance.now() / 700) % 1);
    for (const { objects } of this.#segments) for (const object of objects) object.update(tick);
  }

  #remove(index) {
    const old = this.#segments[index];
    if (!old) return;
    old.group.removeFromParent();
    for (const mesh of old.owned) mesh.geometry.dispose();
  }

  #paint(color) {
    if (!this.#materials.has(color)) {
      this.#materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.45, flatShading: true, side: THREE.DoubleSide, emissive: neonOf(color, this.#look.neon) }));
    }
    return this.#materials.get(color);
  }

  #build(segment, index, color, isLast) {
    const group = new THREE.Group();
    const meshes = segmentMeshes(segment);
    const owned = [];
    const add = (data, material) => {
      if (data.empty) return null;
      const mesh = new THREE.Mesh(toGeometry(data), material);
      if (material === this.#deck) mesh.geometry.computeVertexNormals();
      mesh.castShadow = mesh.receiveShadow = true;
      owned.push(mesh);
      group.add(mesh);
      return mesh;
    };
    const floor = add(meshes.deck, this.#deck);
    floor.userData.segment = index;
    add(meshes.slab, this.#paint(color));
    add(meshes.rails, this.#paint(color));
    for (const strip of turboStrips(segment.frames)) add(strip, this.#turbo);
    if (segment.piece.id !== 'chegada') group.add(archway(segment.frames.at(-1), index, color, isLast));
    const objects = segment.entry.objects.map((placed) => {
      const object = createObject(findObject(placed.type), objectPose(segment, placed), placed.x < 0 ? -1 : 1, phaseOf(index, placed.s));
      group.add(object.group);
      return object;
    });
    for (const car of segment.traffic) {
      const object = createObject(findObject(car.type), { ...car, ...trafficPose({ ...car, frames: segment.frames }, 0), frames: segment.frames }, 1, 0);
      group.add(object.group);
      objects.push(object);
    }
    if (segment.piece.traffic) group.add(island(segment.frames[Math.floor(segment.frames.length / 2)], segment.entry.flip ? 1 : -1));
    return { group, objects, owned, deck: floor };
  }
}

const ISLAND = 12; // raio da ilha da rotatória (m)
const lawn = new THREE.MeshStandardMaterial({ color: 0x3fae5a, roughness: 0.9 });
const kerb = new THREE.MeshStandardMaterial({ color: 0xf5f7ff, roughness: 0.6 });

// A ilha no centro do arco da rotatória (raio 26 no desenho do trecho), do lado de dentro da curva do meio.
// side: 1 = à direita da pista, -1 = à esquerda (a curva do meio vira para a esquerda quando não está espelhada).
function island(frame, side) {
  const group = new THREE.Group();
  group.position.copy(frame.p).addScaledVector(frame.right, 26 * side);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND, ISLAND, 1.2, 40), lawn);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(ISLAND, 0.35, 8, 48).rotateX(Math.PI / 2), kerb);
  top.receiveShadow = true;
  edge.position.y = 0.6;
  group.add(top, edge);
  return group;
}

// Faixas que aceleram: tapete de setas no meio da pista.
function turboStrips(frames) {
  const strips = [];
  let strip = null;
  for (const frame of frames) {
    if (!frame.turbo) { strip = null; continue; }
    if (!strip) { strip = { positions: [], uvs: [], indices: [] }; strips.push(strip); }
    for (const [x, u] of [[-2.4, 0], [2.4, 1]]) {
      const p = onFrame(frame, x, 0.03);
      strip.positions.push(p.x, p.y, p.z);
      strip.uvs.push(u, frame.s / 4);
    }
    const n = strip.positions.length / 3;
    if (n >= 4) strip.indices.push(n - 4, n - 3, n - 1, n - 4, n - 1, n - 2);
  }
  return strips.filter(({ indices }) => indices.length);
}

const post = new THREE.CylinderGeometry(0.22, 0.22, 6.4, 12).translate(0, 3.2, 0);
const banner = new THREE.BoxGeometry(13.2, 1.3, 0.25);

// Portal do checkpoint, com o número do trecho (ou a bandeira quadriculada no fim).
function archway(frame, index, color, isLast) {
  const arch = new THREE.Group();
  arch.position.copy(frame.p);
  arch.quaternion.copy(basisQuat(frame.right, frame.up, frame.forward));
  const metal = new THREE.MeshStandardMaterial({ color: 0xf5f7ff, roughness: 0.4 });
  for (const x of [-6.35, 6.35]) {
    const mesh = new THREE.Mesh(post, metal);
    mesh.position.x = x;
    mesh.castShadow = true;
    arch.add(mesh);
  }
  const map = isLast ? checker() : text(index ? `CHECKPOINT ${index}` : 'LARGADA', { size: [1024, 100], background: color, color: '#10132a', font: 64 });
  const sign = new THREE.Mesh(banner, new THREE.MeshStandardMaterial({ map, roughness: 0.6, transparent: !isLast }));
  sign.position.y = 6;
  arch.add(sign);
  return arch;
}
