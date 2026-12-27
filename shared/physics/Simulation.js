import { RAPIER, addMovingBody, addSegment } from './colliders.js';
import { Car, NO_INPUT } from './Car.js';
import { drive } from './vehicle.js';
import { Hazards } from './Hazards.js';
import { usePower } from './powers.js';
import { DT, GRAVITY, WET_GRIP } from '../config/physics.js';
import { applyEffect } from '../objects/effects.js';
import { findObject } from '../objects/catalog.js';
import { movingPose, phaseOf } from '../objects/motion.js';
import { objectPose } from '../objects/placement.js';
import { nearest } from '../track/frames.js';
import { length, scale, sub } from '../math/vec.js';

const NEAR = 30; // objetos além disso nem são testados (m)

// O mundo físico de uma rodada. O servidor roda a versão que vale; cada navegador roda a mesma para o carro
// responder na hora.
export class Simulation {
  tick = 0;
  cars = new Map();
  events = []; // o que aconteceu no último passo: { type, car, … }
  hazards = new Hazards(); // mísseis e manchas de óleo
  watchHits = false; // anota quem pôs o objeto em que o carro bateu (só o servidor precisa)
  goTick = 0; // passo da largada: antes dele os carros ficam parados
  #objects = [];
  #movers = [];

  constructor(layout) {
    this.layout = layout;
    this.grip = layout.wet ? WET_GRIP : 1;
    this.segments = [...layout.segments, layout.finishSegment()];
    this.world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
    this.world.timestep = DT;
    this.segments.forEach((segment, index) => {
      addSegment(this.world, segment);
      for (const placed of segment.entry.objects) this.#addObject(segment, index, placed);
      for (const car of segment.traffic) this.#addMover(findObject(car.type), { ...car, frames: segment.frames }, 0);
    });
    this.world.step(); // deixa os raios enxergarem a pista
  }

  #addObject(segment, index, placed) {
    const object = findObject(placed.type);
    const entry = { object, pose: objectPose(segment, placed), side: placed.x < 0 ? -1 : 1, phase: phaseOf(index, placed.s), owner: placed.owner };
    if (!object.solid) { this.#objects.push(entry); return; }
    this.#addMover(object, entry.pose, entry.phase, entry);
  }

  #addMover(object, pose, phase, entry = { object, pose, phase }) {
    entry.body = addMovingBody(this.world, object, movingPose(object, pose, 0, phase));
    this.#movers.push(entry);
  }

  get frozen() { return this.tick < this.goTick; }

  addCar(id) {
    const car = new Car(this.world, id);
    this.cars.set(id, car);
    return car;
  }

  removeCar(id) {
    const car = this.cars.get(id);
    if (!car) return;
    this.world.removeRigidBody(car.body);
    this.cars.delete(id);
  }

  // Volta (ou pula) para um passo: põe as partes móveis onde estavam nele.
  rewind(tick) {
    this.tick = tick;
    for (const { object, pose, phase, body } of this.#movers) {
      const { position, rotation } = movingPose(object, pose, tick, phase);
      body.setTranslation(position, true);
      body.setRotation(rotation, true);
    }
  }

  // Avança 1/60 s. As entradas estão em car.input.
  step() {
    this.events = [];
    this.tick += 1;
    for (const { object, pose, phase, body } of this.#movers) {
      const { position, rotation } = movingPose(object, pose, this.tick, phase);
      // o carro do trânsito que volta ao começo salta: sem isso ele arremessaria quem estivesse no caminho
      if (length(sub(position, body.translation())) > 4) {
        body.setTranslation(position, true);
        body.setRotation(rotation, true);
        continue;
      }
      body.setNextKinematicTranslation(position);
      body.setNextKinematicRotation(rotation);
    }
    const cars = [...this.cars.values()].filter((car) => car.active);
    for (const car of cars) car.read();
    if (!this.frozen) for (const car of cars) if (car.input.use && car.item) this.#use(car, cars);
    this.events.push(...this.hazards.step(this, cars));
    for (const car of cars) this.#advance(car);
    this.world.step();
    for (const car of cars) car.read();
    if (this.watchHits) this.#noteHits(cars);
  }

  #use(car, cars) {
    const event = usePower(car, cars, this);
    if (event) this.events.push(event);
  }

  // Carros ainda correndo à frente deste, do mais perto ao líder.
  ahead(car) {
    const progress = (other) => { const { segment, s } = this.locate(other); return segment * 1e4 + s; };
    const mine = progress(car);
    return [...this.cars.values()].filter((other) => other !== car && other.active && !other.braking)
      .map((other) => ({ other, at: progress(other) })).filter(({ at }) => at > mine)
      .sort((a, b) => a.at - b.at).map(({ other }) => other);
  }

  #noteHits(cars) {
    for (const { owner, body } of this.#movers) {
      if (!owner) continue;
      for (const car of cars) {
        if (length(sub(body.translation(), car.position)) > NEAR) continue;
        for (let i = 0; i < body.numColliders(); i++) {
          this.world.contactPair(car.collider, body.collider(i), (manifold) => { if (manifold.numContacts()) car.blame = { by: owner, tick: this.tick }; });
        }
      }
    }
  }

  #advance(car) {
    if (car.turbo > 0) car.turbo -= 1;
    if (car.ghost > 0) car.ghost -= 1;
    if (car.shield > 0) car.shield -= 1;
    car.syncGroups();
    const surface = this.#surfaceUnder(car);
    if (this.frozen) car.velocity = { x: car.velocity.x * 0.8, y: car.velocity.y, z: car.velocity.z * 0.8 };
    if (car.braking) car.velocity = scale(car.velocity, 0.965);
    car.write();
    drive(this.world, car, this.frozen || car.braking ? NO_INPUT : car.input, surface);
  }

  // O que está embaixo e em volta do carro: faixa turbo, loop, gelo, vento…
  #surfaceUnder(car) {
    const spot = this.locate(car);
    const surface = { grip: this.grip, frame: spot.frame, frameX: spot.x, frameHeight: Math.abs(spot.y), boosted: Boolean(spot.frame.turbo) && Math.abs(spot.y) < 1.6 };
    for (const entry of [...this.#objects, ...this.hazards.spills]) {
      if (length(sub(entry.pose.position, car.position)) > NEAR) continue;
      const effect = applyEffect(entry, car, this.tick, spot.frame);
      if (effect && entry.owner) car.blame = { by: entry.owner, tick: this.tick };
      if (effect?.grip !== undefined) surface.grip = Math.min(surface.grip, effect.grip);
      if (effect?.boosted) surface.boosted = true;
      if (effect?.event) this.events.push({ type: effect.event, car: car.id });
    }
    return surface;
  }

  // Ponto da pista mais perto do carro, entre o último checkpoint e os dois trechos seguintes.
  locate = (car) => {
    let best = null;
    for (let i = car.checkpoint; i <= Math.min(car.checkpoint + 2, this.segments.length - 1); i++) {
      const spot = nearest(this.segments[i].frames, car.position);
      if (!best || spot.distance2 < best.distance2) best = { ...spot, segment: i };
    }
    return best;
  };

  dispose() { this.world.free(); }
}
