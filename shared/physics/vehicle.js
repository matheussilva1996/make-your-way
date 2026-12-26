import { RAPIER } from './colliders.js';
import { add, addScaled, clamp, cross, dot, length, normalize, reject, rotate, scale, vec, UP } from '../math/vec.js';
import { AIR, CAR_BODY, DRIVE, DT, GROUPS, GUIDE, STEERING, SUSPENSION, TIRES, WHEELS } from '../config/physics.js';

const { mass } = CAR_BODY;
const REACH = SUSPENSION.rayUp + SUSPENSION.rest;

// Um passo de direção: suspensão, pneus, motor e ajuda no ar. As quatro rodas são raios que saem da lataria.
// surface: { grip, boosted, frame, frameHeight } — o que a pista e os objetos fazem com o carro neste passo.
export function drive(world, car, input, surface) {
  updateSteering(car, input);
  const contacts = WHEELS.map((wheel) => castWheel(world, car, wheel));
  car.grounded = contacts.filter(Boolean).length;
  const speed = dot(car.velocity, car.forward);
  const boosting = surface.boosted || car.turbo > 0;
  contacts.forEach((contact, i) => { if (contact) pushWheel(car, contact, i < 2, input, speed, boosting, surface.grip); });

  if (car.grounded > 0) {
    const v = length(car.velocity);
    const downforce = Math.min(DRIVE.downforceMax, DRIVE.downforce * v * v);
    car.body.applyImpulse(scale(car.up, -downforce * mass * DT * (car.grounded / 4)), true);
  } else stabilize(car, input, surface.frame);
  if (surface.frame?.guide && surface.frameHeight < 2.5) guide(car, surface);
  car.body.applyImpulse(scale(car.velocity, -DRIVE.drag * length(car.velocity) * mass * DT), true);
}

function updateSteering(car, input) {
  const step = STEERING.rate * DT;
  car.steer += clamp(input.steer - car.steer, -step, step);
}

// Quanto as rodas viram: muito devagar, pouco rápido (sempre perto do limite dos pneus).
export function wheelAngle(steer, speed) {
  return steer * Math.min(STEERING.max, STEERING.min + STEERING.grip / (speed * speed + 1));
}

function castWheel(world, car, [x, z]) {
  const { anchorY, rayUp, rest, stiffness, damping } = SUSPENSION;
  const origin = add(car.position, rotate(car.rotation, vec(x, anchorY + rayUp, z)));
  const hit = world.castRayAndGetNormal(new RAPIER.Ray(origin, scale(car.up, -1)), REACH, true, undefined, GROUPS.wheel);
  if (!hit) return null;
  const { normal } = hit;
  if (dot(normal, car.up) < 0.35) return null; // parede ou mureta não é chão
  const point = addScaled(origin, car.up, -hit.timeOfImpact);
  const lever = add(point, scale(car.position, -1));
  const velocity = add(car.velocity, cross(car.spin, lever));
  const squeeze = rest - (hit.timeOfImpact - rayUp);
  const load = Math.max(0, (stiffness * squeeze - damping * dot(velocity, normal)) / 4);
  return { point, normal, velocity, load };
}

// load e as outras contas são acelerações (força / massa do carro).
function pushWheel(car, { point, normal, velocity, load }, front, input, speed, boosting, grip) {
  const impulse = scale(normal, load * DT);
  const angle = front ? wheelAngle(car.steer, speed) : 0;
  const heading = addScaled(scale(car.forward, Math.cos(angle)), car.right, Math.sin(angle));
  const along = normalize(reject(heading, normal));
  const side = cross(along, normal);

  const slip = dot(velocity, side);
  const wanted = (-slip * TIRES.stiffness) / 4;
  const braking = input.brake > 0 && speed > 4;
  let limit = Math.max(load, 2) * DT * (front ? TIRES.front : TIRES.rear) * grip * (!front && braking ? TIRES.brakeRear : 1);
  if (Math.abs(wanted) > limit) limit *= TIRES.slide;
  const lateral = clamp(wanted, -limit, limit);
  const traction = (engine(input, speed, boosting) * DT * Math.min(1, grip * 1.6)) / 4;

  // a força dos pneus age um pouco acima do chão: o carro inclina sem capotar em toda curva
  const height = dot(add(car.position, scale(point, -1)), normal);
  const contact = addScaled(point, normal, height * (1 - TIRES.rollCenter));
  car.body.applyImpulseAtPoint(scale(impulse, mass), point, true);
  car.body.applyImpulseAtPoint(scale(add(scale(side, lateral), scale(along, traction)), mass), contact, true);
}

function engine({ gas, brake }, speed, boosting) {
  const { accel, topSpeed, boostAccel, boostSpeed, reverse, reverseSpeed, coast } = DRIVE;
  if (boosting && !brake) return speed < boostSpeed ? boostAccel : 0;
  if (brake > 0) return speed > 1 ? -DRIVE.brake * brake : speed > -reverseSpeed ? -reverse * brake : 0;
  if (gas > 0) return speed < topSpeed ? accel * gas * clamp((topSpeed - speed) / 8 + 0.15) : speed > topSpeed + 2 ? -coast * 1.6 : 0;
  return -clamp(speed, -1, 1) * coast;
}

// No ar: volta devagar a ficar paralelo ao chão e deixa virar um pouco para acertar o pouso.
function stabilize(car, input, frame) {
  const target = frame?.guide ? frame.up : UP;
  const axis = cross(car.up, target);
  const yaw = dot(car.spin, car.up);
  const tumble = addScaled(car.spin, car.up, -yaw);
  const change = add(scale(axis, AIR.upright), scale(tumble, -AIR.damping));
  const turned = addScaled(change, car.up, -input.steer * AIR.yaw);
  car.spin = addScaled(car.spin, turned, DT);
  car.body.setAngvel(car.spin, true);
}

// Loop e parafuso: vira o carro para o rumo da pista, puxa para o meio e gruda as rodas (se houver velocidade).
function guide(car, { frame, frameX }) {
  const speed = dot(car.velocity, frame.forward);
  if (speed < 6) return;
  const toward = normalize(addScaled(frame.forward, frame.right, clamp(-frameX * 0.05, -0.15, 0.15)));
  const error = dot(cross(car.forward, toward), frame.up);
  const yaw = dot(car.spin, frame.up);
  const twist = clamp((error * GUIDE.yaw - yaw * 0.6) * DT * GUIDE.yaw, -0.5, 0.5);
  const drift = dot(car.velocity, normalize(cross(toward, frame.up)));
  const pull = clamp(speed / 22) * GUIDE.magnet;
  const spin = addScaled(car.body.angvel(), frame.up, twist);
  car.body.setAngvel(spin, true);
  car.body.applyImpulse(scale(add(scale(frame.up, -pull), scale(frame.right, -drift * GUIDE.side)), mass * DT), true);
}
