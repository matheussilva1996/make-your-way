import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MODELS, findCar } from '#shared/config/cars.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const loading = new Map(); // estilo -> promessa do modelo pronto para clonar (null se não carregou)
const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b1118, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.94, envMapIntensity: 1.6 });

function template(style) {
  if (!loading.has(style)) {
    loading.set(style, loader.loadAsync(MODELS[style].url).then(({ scene }) => prepare(scene, MODELS[style])).catch((error) => {
      loading.delete(style); // sem rede agora: tenta de novo quando alguém pedir
      console.warn(`Modelo ${style} não carregou`, error);
      return null;
    }));
  }
  return loading.get(style);
}

// Cópia do carro (promessa). Geometrias e texturas são compartilhadas entre as cópias.
export async function buildCar(id) {
  const { style, color, fixedPaint } = findCar(id);
  const model = await template(style);
  if (!model) return placeholder(color);
  const car = model.clone(true);
  if (!fixedPaint) {
    car.traverse((mesh) => {
      if (!mesh.userData.paint) return;
      mesh.material = mesh.material.clone();
      mesh.material.color.set(color);
      mesh.material.clearcoat = 1;
      mesh.material.clearcoatRoughness = 0.05;
    });
  }
  return car;
}

// Caixa colorida no lugar do carro enquanto o modelo não chega (ou se ele falhar).
export function placeholder(color) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
  for (const [w, h, d, y, z] of [[1.8, 0.5, 4.2, 0.6, 0], [1.5, 0.45, 2, 1.05, 0.2]]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint);
    box.position.set(0, y, z);
    box.castShadow = true;
    car.add(box);
  }
  return car;
}

// Encaixa o modelo no padrão do jogo: frente para -z, rodas no chão, centrado e no comprimento certo.
function prepare(scene, rule) {
  const box = new THREE.Box3().setFromObject(scene, true);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  scene.position.set(-center.x, -box.min.y, -center.z);
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    const name = mesh.material.name ?? '';
    if (rule.paint.test(name)) mesh.userData.paint = true;
    if (mesh.material.transmission > 0 || rule.glass?.test(name)) mesh.material = glass; // vidro com transmissão custa caro
  });
  const fit = new THREE.Group();
  fit.add(scene);
  fit.scale.setScalar(rule.length / size.z);
  fit.rotation.y = rule.flip ? Math.PI : 0;
  const car = new THREE.Group();
  car.add(fit);
  return car;
}
