import { TICK_RATE } from '../../shared/config/game.js';
import { length, sub } from '../../shared/math/vec.js';

const EVERY = 4; // passos entre duas poses gravadas (15 por segundo)
const BEFORE = 2.6 * TICK_RATE;
const AFTER = 1.6 * TICK_RATE;
const NEAR = 60; // só entram na gravação os carros a até esta distância da batida (m)
const HARD = 6; // mudança de velocidade num passo (m/s) que já conta como batida
const BOOM = { fogo: 13, queda: 5, helped: 6 }; // nota de uma eliminação; helped: alguém provocou
const round = (value, k) => Math.round(value * k) / k;

// Guarda os últimos segundos da corrida e recorta a batida mais forte, para o replay do fim da partida.
export class CrashRecorder {
  best = null; // { score, car, tick, booms, frames }; frames: [passo, [id, x, y, z, qx, qy, qz, qw], …]
  #frames = [];
  #booms = []; // [passo, id] de cada explosão
  #pending = null; // batida esperando o "depois" ser gravado
  #speeds = new Map();

  constructor(sim) { this.sim = sim; }

  before() {
    this.#speeds.clear();
    for (const car of this.sim.cars.values()) if (car.active && !car.braking) this.#speeds.set(car.id, car.body.linvel());
  }

  after() {
    const { sim } = this;
    if (sim.frozen) return;
    const swapped = new Set(sim.events.filter((e) => e.power === 'troca').flatMap((e) => [e.car, e.with]));
    for (const [id, old] of this.#speeds) {
      const { x, z } = sim.cars.get(id).velocity;
      const hit = Math.hypot(x - old.x, z - old.z);
      if (hit > HARD && !swapped.has(id)) this.#consider(id, hit);
    }
    if (sim.tick % EVERY === 0) {
      this.#frames.push([sim.tick, ...[...sim.cars.values()].filter((car) => car.active).map(({ id, position: p, rotation: q }) => [
        id, round(p.x, 100), round(p.y, 100), round(p.z, 100), round(q.x, 1e3), round(q.y, 1e3), round(q.z, 1e3), round(q.w, 1e3)])]);
      while (this.#frames[0][0] < sim.tick - BEFORE - AFTER) this.#frames.shift();
    }
    if (this.#pending && sim.tick >= this.#pending.tick + AFTER) this.finish();
  }

  // Um carro caiu ou explodiu. Logo depois de uma batida, deixa ela mais valiosa.
  boom(id, reason, helped) {
    this.#booms.push([this.sim.tick, id]);
    if (this.#pending?.car === id) { this.#pending.score += BOOM[reason]; return; }
    this.#consider(id, BOOM[reason] + (helped ? BOOM.helped : 0));
  }

  #consider(car, score) {
    if (score <= Math.max(this.best?.score ?? 0, this.#pending?.score ?? 0)) return;
    this.#pending = { score, car, tick: this.sim.tick, at: { ...this.sim.cars.get(car).position } };
  }

  // Fecha a gravação que estiver esperando e devolve a melhor da corrida.
  finish() {
    if (this.#pending && this.#pending.score > (this.best?.score ?? 0)) {
      const { score, car, tick, at } = this.#pending;
      const near = ([id, x, y, z]) => id === car || length(sub({ x, y, z }, at)) < NEAR;
      const inside = ([when]) => when >= tick - BEFORE && when <= tick + AFTER;
      this.best = {
        score: round(score, 10), car, tick,
        booms: this.#booms.filter(inside),
        frames: this.#frames.filter(inside).map(([when, ...cars]) => [when, ...cars.filter(near)]),
      };
    }
    this.#pending = null;
    return this.best;
  }
}
