import * as THREE from 'three';
import { fireOn, movingPose, SOLID_PARTS } from '#shared/objects/motion.js';
import { glow } from '../entities/textures.js';

const std = (options) => new THREE.MeshStandardMaterial({ roughness: 0.5, ...options });
const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = part.receiveShadow = true;
  return part;
};
const shared = {
  rubber: std({ color: 0xff7a1f, roughness: 0.25 }), white: std({ color: 0xffffff }), dark: std({ color: 0x23263a }), red: std({ color: 0xe8324a }),
  ice: new THREE.MeshPhysicalMaterial({ color: 0x7fdcff, emissive: 0x1a8fd0, emissiveIntensity: 0.45, roughness: 0.05, transparent: true, opacity: 0.85, clearcoat: 1 }),
  oil: new THREE.MeshPhysicalMaterial({ color: 0x0a0a12, roughness: 0.05, clearcoat: 1, iridescence: 1 }),
  yellow: std({ color: 0xffc928 }), green: std({ color: 0x39c46a }), boost: std({ color: 0xffd23f, emissive: 0xff9500, emissiveIntensity: 0.9 }),
};
const flat = (radius, material) => mesh(new THREE.CylinderGeometry(radius, radius, 0.06, 40), material, 0, 0.03);

// Desenho de cada objeto, no espaço dele (y = 0 é o piso, -z é a frente da pista).
// Devolve as partes fixas e, se houver, animate(tick) ou mover (a parte que segue a física).
const DESIGNS = {
  borracha: ({ radius }) => ({
    parts: [
      mesh(new THREE.TorusGeometry(radius * 0.72, 0.42, 14, 32).rotateX(Math.PI / 2), shared.rubber, 0, 0.42),
      mesh(new THREE.TorusGeometry(radius * 0.62, 0.36, 14, 32).rotateX(Math.PI / 2), shared.white, 0, 1),
      mesh(new THREE.SphereGeometry(0.62, 24, 12), shared.rubber, 0, 1.3),
    ],
  }),
  gelo: ({ area }, half) => ({ parts: [mesh(new THREE.BoxGeometry(half * 2 - 0.1, 0.05, area.z * 2), shared.ice, 0, 0.03)] }),
  ventilador: (_, half, side) => {
    const blades = new THREE.Group();
    for (let i = 0; i < 4; i++) blades.add(mesh(new THREE.BoxGeometry(0.1, 2.5, 0.6).translate(0, 1.25, 0).rotateX((i * Math.PI) / 2), shared.white));
    blades.position.set(side * (half + 1.5), 2.3, 0);
    const wind = Array.from({ length: 10 }, (_, i) => {
      const streak = mesh(new THREE.BoxGeometry(2.6, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }), 0, 0.6 + (i % 4) * 0.7, (i - 4.5) * 1.1);
      streak.castShadow = false;
      return streak;
    });
    return {
      parts: [
        mesh(new THREE.TorusGeometry(2.7, 0.22, 10, 36).rotateY(Math.PI / 2), shared.dark, side * (half + 1.5), 2.3),
        mesh(new THREE.BoxGeometry(1.6, 0.5, 2.4), shared.dark, side * (half + 1.2), -0.6), blades, ...wind,
      ],
      animate: (tick) => {
        blades.rotation.x = tick * 0.35;
        wind.forEach((streak, i) => { streak.position.x = side * (half - ((tick * 0.42 + i * 3.7) % (half * 2))); });
      },
    };
  },
  fogo: (object, half, side, phase) => {
    const flames = Array.from({ length: 9 }, () => {
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xff6a10, blending: THREE.AdditiveBlending, depthWrite: false }));
      return flame;
    });
    const coals = mesh(new THREE.BoxGeometry(object.area.x * 2, 0.12, object.area.z * 2), std({ color: 0x2a2020, emissive: 0xff3300, emissiveIntensity: 0.3 }), 0, 0.06);
    return {
      parts: [coals, ...flames],
      animate: (tick) => {
        const on = fireOn(object, tick, phase);
        const soon = !on && fireOn(object, tick + 30, phase); // aviso: as brasas acendem meio segundo antes
        coals.material.emissiveIntensity = on ? 2 : soon ? 1.2 : 0.15;
        flames.forEach((flame, i) => {
          flame.visible = on;
          const t = (tick * 0.05 + i * 0.37) % 1;
          flame.position.set((i - 4) * 0.6, 0.3 + t * 2.2, Math.sin(i * 2.4) * 0.6);
          flame.scale.setScalar(2.1 * (1.1 - t));
          flame.material.color.setRGB(3, 1.6 - t * 1.3, 0.25);
        });
      },
    };
  },
  mola: ({ area }) => {
    const plate = mesh(new THREE.BoxGeometry(area.x * 2, 0.16, area.z * 2), shared.green, 0, 0.35);
    return {
      parts: [plate, mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16), shared.dark, 0, 0.15)],
      animate: (tick) => { plate.position.y = 0.3 + Math.sin(tick * 0.12) * 0.06; },
    };
  },
  turbo: ({ area }) => ({
    parts: [0, 1, 2].map((i) => {
      const arrow = mesh(new THREE.ConeGeometry(area.x, 1.5, 3).rotateX(-Math.PI / 2).scale(1, 0.05, 1), shared.boost, 0, 0.05, 2 - i * 2);
      return arrow;
    }),
  }),
  oleo: ({ area }) => ({ parts: [flat(area.x, shared.oil), mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 20).rotateZ(Math.PI / 2), shared.red, area.x * 0.7, 0.4, area.z * 0.7)] }),
  transito: (object) => {
    const mover = solidParts(object, shared.yellow);
    mover.add(mesh(new THREE.BoxGeometry(1.6, 0.55, 1.6), shared.dark, 0, 0.75, 0.2));
    for (const x of [-0.85, 0.85]) for (const z of [-1.2, 1.2]) mover.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14).rotateZ(Math.PI / 2), shared.dark, x, -0.4, z));
    return { parts: [], mover };
  },
  barra: (object) => ({ parts: [mesh(new THREE.CylinderGeometry(0.4, 0.6, 1.3, 20), shared.dark, 0, 0.6)], mover: solidParts(object, shared.red) }),
  parede: (object) => ({ parts: [], mover: solidParts(object, shared.yellow) }),
  martelo: (object, half) => {
    const mover = solidParts(object, shared.red);
    mover.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, object.length, 10), shared.dark, 0, -object.length / 2));
    const top = object.length + 1.1;
    const posts = [-1, 1].map((side) => mesh(new THREE.CylinderGeometry(0.2, 0.2, top, 10), shared.white, side * (half + 0.5), top / 2));
    return { parts: [...posts, mesh(new THREE.BoxGeometry(half * 2 + 1.4, 0.35, 0.35), shared.white, 0, top)], mover };
  },
};

function solidParts(object, material) {
  const group = new THREE.Group();
  for (const { half, at } of SOLID_PARTS[object.solid](object)) group.add(mesh(new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2), material, at.x, at.y, at.z));
  return group;
}

export function createObject(object, pose, side, phase) {
  const { parts, animate, mover } = DESIGNS[object.id](object, pose.half, side, phase);
  const group = new THREE.Group();
  const base = new THREE.Group();
  base.position.copy(pose.position);
  base.quaternion.copy(pose.rotation);
  if (parts.length) base.add(...parts);
  group.add(base);
  if (mover) group.add(mover);
  const update = (tick) => {
    animate?.(tick);
    if (!mover) return;
    const { position, rotation } = movingPose(object, pose, tick, phase);
    mover.position.copy(position);
    mover.quaternion.copy(rotation);
  };
  update(0);
  return { group, update };
}
