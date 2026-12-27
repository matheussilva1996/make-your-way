// Robôs que entram na sala e jogam sozinhos, para testar sem juntar gente.
// Uso: npm run bots -- 3 [ws://localhost:3000/ws]
import WebSocket from 'ws';
import { pathToFileURL } from 'node:url';
import { CARS } from '../shared/config/cars.js';
import { TICK_RATE } from '../shared/config/game.js';
import { placementError, snap } from '../shared/objects/placement.js';
import { loadPhysics } from '../shared/physics/colliders.js';
import { Simulation } from '../shared/physics/Simulation.js';
import { packInput, unpackCar } from '../shared/protocol.js';
import { Layout } from '../shared/track/Layout.js';
import { variants } from '../shared/track/pieces/index.js';
import { autopilot } from '../server/game/driver.js';

const any = (list) => list[Math.floor(Math.random() * list.length)];

export class Bot {
  state = null;
  welcome = null;
  #sim = null;
  #seq = 0;
  #timer = null;
  #lane = (Math.random() - 0.5) * 6;

  constructor(url, name, { start = false, rounds } = {}) {
    this.name = name;
    this.auto = { start, rounds };
    this.socket = new WebSocket(url);
    this.socket.on('open', () => this.send({ t: 'join', name, car: any(CARS).id }));
    this.socket.on('message', (data) => this.#receive(JSON.parse(data)));
    this.socket.on('error', (error) => console.error(name, error.message));
    this.socket.on('close', () => this.#stopRace());
  }

  send(message) { if (this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message)); }
  close() { this.socket.close(); }

  #receive(message) {
    if (message.t === 'welcome') this.welcome = message;
    if (message.t === 'full') { console.log(`${this.name}: sala cheia (${message.max})`); this.full = true; }
    if (message.t === 'state') this.#onState(message);
    if (message.t === 'refused') setTimeout(() => this.#build(), 100);
    if (message.t === 'snap') this.#onSnapshot(message);
  }

  #onState(state) {
    const entering = this.state?.phase !== state.phase;
    this.state = state;
    if (state.phase !== 'race') this.#stopRace();
    if (state.phase === 'lobby' && this.auto.start && state.host === this.welcome.id && entering) {
      if (this.auto.rounds) this.send({ t: 'rounds', rounds: this.auto.rounds });
      setTimeout(() => this.send({ t: 'start' }), 300);
    }
    if (state.phase === 'build') this.#build();
    if (state.phase === 'race' && entering) this.#startRace();
  }

  #build() {
    const { step, hand, layout: entries, phase } = this.state;
    if (phase !== 'build' || step === 'done') return;
    const layout = new Layout(entries, { walls: this.state.walls, wet: this.state.wet });
    if (step === 'piece') {
      const options = hand.pieces.flatMap((id) => variants(id).map((turned) => ({ id, ...turned }))).filter(({ id, flip, slope }) => layout.fits(id, flip, slope));
      if (options.length) this.send({ t: 'piece', ...any(options) });
      return;
    }
    const spots = Array.from({ length: 30 }, () => {
      const segment = 1 + Math.floor(Math.random() * layout.count);
      const target = layout.segments[segment];
      const placed = snap(target, any(hand.objects), Math.random() * target.length, (Math.random() - 0.5) * 9);
      return { segment, placed, ok: !placementError(target, placed) };
    }).filter(({ ok }) => ok);
    if (!spots.length) { this.send({ t: 'skip' }); return; }
    const { segment, placed } = spots[0];
    this.send({ t: 'object', id: placed.type, segment, s: placed.s, x: placed.x });
  }

  #startRace() {
    this.#sim = new Simulation(new Layout(this.state.layout, { walls: this.state.walls, wet: this.state.wet }));
    this.#sim.addCar(this.welcome.id);
    this.#seq = 0;
    this.#timer = setInterval(() => this.#drive(), (1000 / TICK_RATE) * 2);
  }

  #stopRace() {
    clearInterval(this.#timer);
    this.#sim?.dispose();
    this.#sim = null;
  }

  #onSnapshot({ c }) {
    const index = this.state?.grid?.indexOf(this.welcome.id) ?? -1;
    if (index >= 0 && this.#sim) this.#sim.cars.get(this.welcome.id).load(unpackCar(c[index]).state);
  }

  #drive() {
    const car = this.#sim.cars.get(this.welcome.id);
    const input = autopilot(this.#sim, car, { lane: this.#lane, skill: 0.95 });
    input.use = car.item && Math.random() < 0.02 ? 1 : 0;
    this.send({ t: 'in', s: this.#seq + 1, d: [packInput(input), packInput({ ...input, use: 0 })] });
    this.#seq += 2;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await loadPhysics();
  const count = Number(process.argv[2] ?? 3);
  const url = process.argv[3] ?? 'ws://localhost:3000/ws';
  const names = ['Robô Zé', 'Robô Bia', 'Robô Leo', 'Robô Nina', 'Robô Tião', 'Robô Lu'];
  for (let i = 0; i < count; i++) new Bot(url, names[i % names.length]);
  console.log(`${count} robôs entrando em ${url} (Ctrl+C para tirar)`);
}
