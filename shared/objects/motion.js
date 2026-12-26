import { add, rotate, vec } from '../math/vec.js';
import { DT } from '../config/physics.js';

// Tudo o que se mexe depende só do número do passo (tick): servidor e navegadores veem o mesmo sem trocar mensagens.
// phase: cada objeto fora de compasso com os outros.
const wave = (tick, period, phase) => Math.sin(((tick * DT) / period) * Math.PI * 2 + phase);

export const phaseOf = (segment, s) => (segment * 2.4 + s * 0.13) % (Math.PI * 2);

export function fireOn({ cycle }, tick, phase) {
  const total = cycle.on + cycle.off;
  return (tick * DT + (phase / (Math.PI * 2)) * total) % total < cycle.on;
}

const axisAngle = (axis, angle) => {
  const s = Math.sin(angle / 2);
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(angle / 2) };
};

const multiply = (a, b) => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
});

const MOVES = {
  spinner: ({ spin }, tick, phase) => ({ offset: vec(0, 0.75, 0), turn: axisAngle(vec(0, 1, 0), tick * DT * spin + phase) }),
  slider: ({ travel, period }, tick, phase, half) => ({ offset: vec(wave(tick, period, phase) * Math.min(travel, half - 1.6), 0.9, 0) }),
  hammer: ({ swing, period, length }, tick, phase) => ({ offset: vec(0, length + 1.1, 0), turn: axisAngle(vec(0, 0, 1), wave(tick, period, phase) * swing) }),
};

// Posição e giro, no mundo, da parte móvel de um objeto sólido.
export function movingPose(object, base, tick, phase) {
  const { offset, turn } = MOVES[object.solid](object, tick, phase, base.half);
  return {
    position: add(base.position, rotate(base.rotation, offset)),
    rotation: turn ? multiply(base.rotation, turn) : base.rotation,
  };
}

// Caixas que formam cada parte móvel: meio tamanho e centro (usadas na colisão e no desenho).
export const SOLID_PARTS = {
  spinner: ({ reach }) => [{ half: vec(reach, 0.28, 0.28), at: vec() }],
  slider: () => [{ half: vec(1.5, 0.9, 0.45), at: vec() }],
  hammer: ({ length }) => [{ half: vec(1.1, 0.85, 0.85), at: vec(0, -length, 0) }],
};
