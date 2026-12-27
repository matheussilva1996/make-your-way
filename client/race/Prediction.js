import { Simulation } from '#shared/physics/Simulation.js';
import { unpackCar } from '#shared/protocol.js';
import { NO_INPUT } from '#shared/physics/Car.js';
import { add, scale, sub, length } from '#shared/math/vec.js';

const MAX_REPLAY = 30; // passos refeitos no máximo a cada retrato (meio segundo de atraso)
const TELEPORT = 7; // correção maior que isso (m) não é suavizada: o carro voltou para o checkpoint
const SETTLE = 11; // rapidez com que uma correção some da tela (1/s)

const mixQuat = (a, b, t) => {
  const k = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -t : t;
  const q = { x: a.x * (1 - t) + b.x * k, y: a.y * (1 - t) + b.y * k, z: a.z * (1 - t) + b.z * k, w: a.w * (1 - t) + b.w * k };
  const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l };
};

// O carro responde na hora, sem esperar o servidor: o navegador roda a mesma física. Quando chega um retrato do
// servidor, todos os carros voltam para ele e os comandos ainda não vistos pelo servidor são refeitos por cima.
// O que sobrar de diferença some aos poucos na tela.
export class Prediction {
  statuses = new Map();
  #seq = 0;
  #pending = []; // comandos que o servidor ainda não usou
  #looks = new Map(); // id -> { from, to, offset, turn }: o que a tela mostra

  constructor(layout, grid, me, goTick) {
    this.grid = grid;
    this.me = me;
    this.sim = new Simulation(layout);
    this.sim.goTick = goTick;
    grid.forEach((id, slot) => {
      const car = this.sim.addCar(id);
      car.place(layout.spawn(0, slot), 0);
      this.statuses.set(id, 'racing');
      const pose = { position: car.position, rotation: car.rotation };
      this.#looks.set(id, { from: pose, to: pose, offset: { x: 0, y: 0, z: 0 } });
    });
  }

  get myCar() { return this.sim.cars.get(this.me); }

  // Um passo com o comando atual. Devolve o número dele, para mandar ao servidor.
  step(input) {
    this.#seq += 1;
    if (this.myCar) {
      this.#pending.push({ seq: this.#seq, input });
      if (this.#pending.length > MAX_REPLAY * 2) this.#pending.shift();
      this.myCar.input = input;
    }
    this.sim.step();
    for (const [id, look] of this.#looks) {
      const { position, rotation } = this.sim.cars.get(id);
      look.from = look.to;
      look.to = { position, rotation };
    }
    return this.#seq;
  }

  reconcile({ k, c, h }) {
    const { sim } = this;
    sim.rewind(k);
    sim.hazards.load(sim.segments, h);
    c.map(unpackCar).forEach(({ index, ack, status, state }) => {
      const id = this.grid[index];
      sim.cars.get(id).load(state);
      this.statuses.set(id, status);
      if (id === this.me) this.#pending = this.#pending.filter(({ seq }) => seq > ack);
    });
    for (const { input } of this.#pending.slice(-MAX_REPLAY)) {
      this.myCar.input = input;
      sim.step();
    }
    if (this.myCar) this.myCar.input = NO_INPUT;
    for (const [id, look] of this.#looks) this.#absorb(look, sim.cars.get(id));
  }

  // Guarda a diferença entre onde o carro estava na tela e onde ele deveria estar.
  #absorb(look, { position, rotation }) {
    const jump = sub(look.to.position, position);
    look.offset = length(jump) > TELEPORT ? { x: 0, y: 0, z: 0 } : add(look.offset, jump);
    look.from = length(jump) > TELEPORT ? { position, rotation } : { position: sub(look.from.position, jump), rotation: look.from.rotation };
    look.to = { position, rotation };
  }

  settle(dt) {
    const keep = Math.exp(-dt * SETTLE);
    for (const look of this.#looks.values()) look.offset = scale(look.offset, keep);
  }

  // Posição para desenhar, entre os dois últimos passos (alpha de 0 a 1).
  pose(id, alpha) {
    const { from, to, offset } = this.#looks.get(id);
    return {
      position: add(add(scale(from.position, 1 - alpha), scale(to.position, alpha)), offset),
      rotation: mixQuat(from.rotation, to.rotation, alpha),
    };
  }

  dispose() { this.sim.dispose(); }
}
