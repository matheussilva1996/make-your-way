import { add, addScaled, clamp, dot, length, normalize, rotate, scale, sub, unrotate, vec } from '../math/vec.js';
import { CAR_BODY, DT } from '../config/physics.js';
import { hasRail } from '../track/frames.js';
import { fireOn } from './motion.js';

const { half } = CAR_BODY;

// O carro está na área do objeto? Usa o centro do carro, com uma folga do tamanho dele.
function inside({ area }, p, pad = 0.6) {
  return Math.abs(p.x) < area.x + pad && p.y > -0.6 && p.y < area.y && Math.abs(p.z) < area.z + pad;
}

// frame: quadro da pista onde o carro está.
// Age sobre o carro (velocidades mudadas direto) e devolve { grip } e { event } quando for o caso.
export function applyEffect({ object, pose, side, phase }, car, tick, frame) {
  if (object.radius) return bounce(object, pose, car);
  const p = unrotate(pose.rotation, sub(car.position, pose.position));
  if (!inside(object, p)) return null;
  if (car.shield > 0 && (object.cycle || object.twist)) return null; // escudo: fogo e óleo não pegam
  if (object.cycle) return fireOn(object, tick, phase) ? { event: 'burn' } : null;
  if (object.wind) {
    const { wind, grip } = hasRail(frame, side > 0 ? 'left' : 'right') ? object : object.open;
    car.velocity = addScaled(car.velocity, rotate(pose.rotation, vec(-side, 0.05, 0)), wind * DT);
    return { grip };
  }
  if (object.jump) {
    const up = rotate(pose.rotation, vec(0, 1, 0));
    const missing = object.jump - dot(car.velocity, up);
    if (missing < object.jump * 0.5) return null; // já está subindo
    car.velocity = addScaled(car.velocity, up, missing);
    return { event: 'jump' };
  }
  if (object.turbo) {
    car.velocity = addScaled(car.velocity, car.forward, object.turbo * DT * 2);
    return { boosted: true };
  }
  if (object.twist) {
    const spin = dot(car.spin, car.up);
    const target = object.twist * (spin < 0 ? -1 : 1);
    car.spin = addScaled(car.spin, car.up, (target - spin) * 0.25);
    return { grip: 0.2 };
  }
  return { grip: object.grip };
}

// Borracha: empurra para longe do centro quem encostar, com força fixa.
function bounce({ radius, kick, lift }, pose, car) {
  const middle = add(pose.position, rotate(pose.rotation, vec(0, 0.7, 0)));
  const local = unrotate(car.rotation, sub(middle, car.position));
  const near = vec(clamp(local.x, -half.x, half.x), clamp(local.y, -half.y, half.y), clamp(local.z, -half.z, half.z));
  if (length(sub(local, near)) > radius + 0.12) return null;
  const up = rotate(pose.rotation, vec(0, 1, 0));
  const away = sub(car.position, middle);
  const flat = normalize(addScaled(away, up, -dot(away, up)));
  const leaving = dot(car.velocity, flat);
  if (leaving > kick * 0.6) return null;
  car.velocity = add(addScaled(car.velocity, flat, kick - leaving), scale(up, lift));
  car.spin = addScaled(car.spin, up, clamp(local.x, -1, 1) * 1.5);
  return { event: 'bounce' };
}
