import * as THREE from 'three';
import { itemBoxes } from '#shared/objects/itemBoxes.js';
import { text } from '../entities/textures.js';

// Caixas "?" que dão poderes.
export class ItemBoxes {
  #group = new THREE.Group();

  constructor(scene, layout) {
    const material = new THREE.MeshStandardMaterial({ map: text('?', { size: [128, 128], background: '#7a4dff', font: 96 }), emissive: 0x5b2fff, emissiveIntensity: 0.35, roughness: 0.3 });
    const geometry = new THREE.BoxGeometry(1.3, 1.3, 1.3);
    for (const position of itemBoxes(layout)) {
      const box = new THREE.Mesh(geometry, material);
      box.position.copy(position);
      box.position.y += 0.35;
      box.castShadow = true;
      this.#group.add(box);
    }
    scene.add(this.#group);
  }

  // visible: texto com 1 para cada caixa disponível.
  update(visible) {
    const angle = performance.now() / 900;
    this.#group.children.forEach((box, i) => {
      box.visible = visible[i] !== '0';
      box.rotation.set(0.35, angle + i, 0);
    });
  }

  dispose() { this.#group.removeFromParent(); }
}
