import { RAPIER } from './colliders.js';
import { CAR_BODY, GROUPS } from '../config/physics.js';
import { rotate, vec, yawQuat } from '../math/vec.js';

export const NO_INPUT = Object.freeze({ steer: 0, gas: 0, brake: 0, use: 0 });
const ZERO = vec();

// Carro na simulação: o corpo do Rapier e o pouco de estado que não está nele. Tudo o que muda o futuro do carro
// precisa estar em save()/load(): é com isso que o navegador volta no tempo e refaz os passos (Prediction.js).
export class Car {
  steer = 0; // volante já suavizado (-1 a 1)
  turbo = 0; // passos de turbo que faltam
  ghost = 0; // passos sem bater em ninguém (acabou de voltar)
  shield = 0; // passos de escudo que faltam
  item = null; // poder guardado
  checkpoint = 0; // último checkpoint por onde passou
  active = true; // fora da pista (caiu, chegou) = false
  braking = false; // chegou: freia sozinho
  input = NO_INPUT;
  grounded = 0; // rodas no chão no último passo
  blame = null; // { by, tick }: quem mexeu com ele por último (só para as estatísticas, não muda a física)
  #ghosted = false;

  constructor(world, id) {
    this.id = id;
    const { mass, massY, inertia, half, centerY } = CAR_BODY;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCanSleep(false).setCcdEnabled(true)
      .setAdditionalMassProperties(mass, vec(0, massY, 0), vec(mass * inertia.x, mass * inertia.y, mass * inertia.z), yawQuat(0)));
    const round = 0.12;
    this.collider = world.createCollider(RAPIER.ColliderDesc.roundCuboid(half.x - round, half.y - round, half.z - round, round)
      .setTranslation(0, centerY, 0).setDensity(0).setFriction(CAR_BODY.friction).setRestitution(CAR_BODY.restitution)
      .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setCollisionGroups(GROUPS.car), this.body);
    this.read();
  }

  // Copia posição e velocidade do corpo para o começo do passo.
  read() {
    this.position = this.body.translation();
    this.rotation = this.body.rotation();
    this.velocity = this.body.linvel();
    this.spin = this.body.angvel();
    this.forward = rotate(this.rotation, vec(0, 0, -1));
    this.up = rotate(this.rotation, vec(0, 1, 0));
    this.right = rotate(this.rotation, vec(1, 0, 0));
  }

  // Devolve ao corpo as velocidades mexidas neste passo.
  write() {
    this.body.setLinvel(this.velocity, true);
    this.body.setAngvel(this.spin, true);
  }

  place({ position, rotation }, checkpoint, ghost = 0) {
    this.body.setTranslation(position, true);
    this.body.setRotation(rotation, true);
    this.body.setLinvel(ZERO, true);
    this.body.setAngvel(ZERO, true);
    Object.assign(this, { steer: 0, turbo: 0, shield: 0, ghost, checkpoint, braking: false, input: NO_INPUT, blame: null });
    this.setActive(true);
    this.syncGroups();
    this.read();
  }

  setActive(active) {
    if (this.active === active) return;
    this.active = active;
    this.body.setEnabled(active);
  }

  syncGroups() {
    const ghosted = this.ghost > 0;
    if (ghosted === this.#ghosted) return;
    this.#ghosted = ghosted;
    this.collider.setCollisionGroups(ghosted ? GROUPS.ghost : GROUPS.car);
  }

  save() {
    const { body, steer, turbo, ghost, shield, item, checkpoint, active, braking, input } = this;
    return {
      position: body.translation(), rotation: body.rotation(), velocity: body.linvel(), spin: body.angvel(),
      steer, turbo, ghost, shield, item, checkpoint, active, braking, input,
    };
  }

  load({ position, rotation, velocity, spin, active, ...rest }) {
    this.setActive(active);
    this.body.setTranslation(position, true);
    this.body.setRotation(rotation, true);
    this.body.setLinvel(velocity, true);
    this.body.setAngvel(spin, true);
    Object.assign(this, rest);
    this.syncGroups();
    this.read();
  }
}
