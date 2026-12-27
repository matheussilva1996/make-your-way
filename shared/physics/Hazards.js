import { basisQuat, clamp, length, sub } from '../math/vec.js';
import { frameAt, onFrame } from '../track/frames.js';
import { findObject } from '../objects/catalog.js';
import { DT } from '../config/physics.js';
import { blast } from './powers.js';

const MISSILE = { speed: 60, ticks: 270, height: 0.9, steer: 16, hit: 2.7, lock: 4.2 }; // m/s, passos, m, m/s para o lado, m
const SPILL = { ticks: 720, behind: 4.5, max: 12 };
const OIL = findObject('oleo');
const round = (value) => Math.round(value * 1000) / 1000;

// O que os poderes deixam na pista: mísseis no ar e manchas de óleo. É estado da simulação, então vai inteiro em
// cada retrato: o navegador volta para ele e refaz os passos.
export class Hazards {
  missiles = []; // { owner, target, segment, s, x, left }
  spills = []; // { owner, segment, s, x, until, object, pose }

  spill(car, { segments, tick, locate }) {
    const spot = locate(car);
    const { frames } = segments[spot.segment];
    let s = Math.max(0, spot.s - SPILL.behind);
    while (s > 0 && frameAt(frames, s).open) s = Math.max(0, s - 2); // em cima de um buraco: cai antes dele
    const frame = frameAt(frames, s);
    this.#pour(segments, { owner: car.id, segment: spot.segment, s: round(s), x: round(clamp(spot.x, frame.from + 1, frame.to - 1)), until: tick + SPILL.ticks });
    if (this.spills.length > SPILL.max) this.spills.shift();
  }

  #pour(segments, spill) {
    const frame = frameAt(segments[spill.segment].frames, spill.s);
    const pose = { position: onFrame(frame, spill.x, 0), rotation: basisQuat(frame.right, frame.up, frame.forward) };
    this.spills.push({ ...spill, object: OIL, pose });
  }

  // Persegue quem estiver logo à frente; sem ninguém, segue a pista reto.
  launch(car, sim) {
    const { segment, s, x } = sim.locate(car);
    this.missiles.push({ owner: car.id, target: sim.ahead(car)[0]?.id ?? 0, segment, s: s + 3.5, x, left: MISSILE.ticks });
  }

  // Avança um passo. Devolve os acontecimentos.
  step(sim, cars) {
    const events = [];
    this.spills = this.spills.filter(({ until }) => until > sim.tick);
    this.missiles = this.missiles.filter((missile) => {
      if (!this.#fly(missile, sim)) return false;
      const at = missilePosition(sim.segments, missile);
      const victim = cars.find((car) => car.id !== missile.owner && car.ghost === 0 && !car.braking
        && length(sub(car.position, at)) < (car.id === missile.target ? MISSILE.lock : MISSILE.hit));
      if (!victim) return true;
      const blocked = victim.shield > 0;
      if (!blocked) {
        blast(victim);
        victim.blame = { by: missile.owner, tick: sim.tick };
      }
      events.push({ type: 'hit', car: victim.id, by: missile.owner, blocked });
      return false;
    });
    return events;
  }

  #fly(missile, sim) {
    missile.left -= 1;
    missile.s += MISSILE.speed * DT;
    while (missile.s > sim.segments[missile.segment].length) {
      missile.s -= sim.segments[missile.segment].length;
      missile.segment += 1;
      if (missile.segment >= sim.segments.length) return false;
    }
    const target = sim.cars.get(missile.target);
    if (target?.active) {
      const step = MISSILE.steer * DT;
      missile.x += clamp(sim.locate(target).x - missile.x, -step, step);
    }
    const { from, to } = frameAt(sim.segments[missile.segment].frames, missile.s);
    missile.x = clamp(missile.x, from + 0.5, to - 0.5);
    return missile.left > 0;
  }

  get empty() { return !this.missiles.length && !this.spills.length; }

  pack() {
    return [
      this.missiles.map(({ owner, target, segment, s, x, left }) => [owner, target, segment, round(s), round(x), left]),
      this.spills.map(({ owner, segment, s, x, until }) => [owner, segment, s, x, until]),
    ];
  }

  load(segments, [missiles, spills] = [[], []]) {
    this.missiles = missiles.map(([owner, target, segment, s, x, left]) => ({ owner, target, segment, s, x, left }));
    this.spills = [];
    for (const [owner, segment, s, x, until] of spills) this.#pour(segments, { owner, segment, s, x, until });
  }
}

export const missileFrame = (segments, { segment, s }) => frameAt(segments[segment].frames, s);
export const missilePosition = (segments, missile) => onFrame(missileFrame(segments, missile), missile.x, MISSILE.height);
