import { SNAPSHOT_EVERY, TICK_RATE } from '../../../shared/config/game.js';
import { packCar } from '../../../shared/protocol.js';
import { InputQueue } from '../InputQueue.js';
import { Race } from '../Race.js';
import { ResultsPhase } from './ResultsPhase.js';

const OUTRO = 2.5 * TICK_RATE; // passos mostrando a chegada antes do ranking

// Corrida: roda a rodada (Race) e manda os retratos dela para os jogadores.
export class RacePhase {
  name = 'race';
  #race;
  #queues = new Map();
  #events = [];
  #outro = OUTRO;

  constructor(room) { this.room = room; }

  enter() {
    const ids = this.#gridOrder().map(({ id }) => id);
    this.#race = new Race(this.room.layout, ids, this.room.attempts);
    for (const id of ids) this.#queues.set(id, new InputQueue());
  }

  // Quem tem menos pontos larga na frente.
  #gridOrder() { return [...this.room.online].sort((a, b) => a.score - b.score); }

  joined(player) { this.#race.comeBack(player.id); }
  left(player) { this.#race.leave(player.id); }

  receive(player, { t, s, d }) {
    if (t === 'in') this.#queues.get(player.id)?.push(s, d);
    if (t === 'giveUp') this.#race.giveUp(player.id);
  }

  tick() {
    const race = this.#race;
    for (const { id, car } of race.racers) car.input = this.#queues.get(id).next();
    race.step();
    this.#events.push(...race.events);
    if (race.tick % SNAPSHOT_EVERY === 0) this.#send();
    if (race.over && --this.#outro <= 0) this.#finish();
  }

  #send() {
    const { racers, tick, boxes, lead } = this.#race;
    const message = { t: 'snap', k: tick, l: lead, b: boxes.join(''), c: racers.map((racer, i) => packCar(i, racer, this.#queues.get(racer.id).ack)) };
    if (this.#events.length) message.e = this.#events;
    this.#events = [];
    this.room.broadcast(message);
  }

  #finish() {
    const rows = this.room.players.map((player) => {
      const racer = this.#race.find(player.id);
      const gained = racer?.points ?? 0;
      const row = { id: player.id, before: player.score, gained, segments: racer?.segments ?? 0, place: racer?.place ?? 0 };
      player.score += gained;
      return row;
    });
    this.room.setPhase(new ResultsPhase(this.room, rows));
  }

  view() { return { grid: this.#race.racers.map(({ id }) => id), goTick: this.#race.sim.goTick }; }

  dispose() { this.#race.dispose(); }
}
