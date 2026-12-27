import { SNAPSHOT_EVERY, TICK_RATE } from '../../../shared/config/game.js';
import { packCar } from '../../../shared/protocol.js';
import { addStats } from '../awards.js';
import { InputQueue } from '../InputQueue.js';
import { botInput } from '../bots.js';
import { Race } from '../Race.js';
import { ResultsPhase } from './ResultsPhase.js';

const OUTRO = 2.5 * TICK_RATE; // passos mostrando a chegada antes do ranking

// Corrida: roda a rodada (Race) e manda os retratos dela para os jogadores.
export class RacePhase {
  name = 'race';
  #race;
  #queues = new Map();
  #events = [];
  #bots = new Map(); // id -> bot que está nesta corrida
  #outro = OUTRO;

  constructor(room) { this.room = room; }

  enter() {
    const ids = this.#gridOrder().map(({ id }) => id);
    this.#race = new Race(this.room.layout, ids, this.room.attempts, this.room.bots.map(({ id }) => id));
    for (const id of ids) this.#queues.set(id, new InputQueue());
    for (const bot of this.room.bots) this.#bots.set(bot.id, bot);
  }

  // Quem tem menos pontos larga na frente.
  #gridOrder() { return [...this.room.online].sort((a, b) => a.score - b.score); }

  joined(player) { this.#race.comeBack(player.id); }
  left(player) { this.#race.leave(player.id); }

  receive(player, { t, s, d }) {
    if (t === 'in') this.#queues.get(player.id)?.push(s, d);
    if (t === 'reset') this.#race.reset(player.id);
  }

  tick() {
    const race = this.#race;
    for (const { id, car, status } of race.racers) {
      const bot = this.#bots.get(id);
      if (!bot) car.input = this.#queues.get(id).next();
      else if (status === 'racing') car.input = botInput(race.sim, car, bot, this.room.botLevel);
    }
    race.step();
    this.#events.push(...race.events);
    if (race.tick % SNAPSHOT_EVERY === 0) this.#send();
    if (race.over && --this.#outro <= 0) this.#finish();
  }

  #send() {
    const { racers, tick, boxes, lead, deadlines } = this.#race;
    const message = { t: 'snap', k: tick, l: lead, d: deadlines, b: boxes.join(''), c: racers.map((racer, i) => packCar(i, racer, this.#queues.get(racer.id).ack)) };
    const { hazards } = this.#race.sim;
    if (!hazards.empty) message.h = hazards.pack();
    if (this.#events.length) message.e = this.#events;
    this.#events = [];
    this.room.broadcast(message);
  }

  #finish() {
    const best = this.#race.recorder.finish();
    if (best && best.score > (this.room.bestCrash?.score ?? 0)) {
      this.room.bestCrash = { ...best, layout: structuredClone(this.room.layout.toJSON()), wet: this.room.wet };
    }
    const rows = this.room.players.map((player) => {
      const racer = this.#race.find(player.id);
      const gained = racer?.points ?? 0;
      const row = { id: player.id, before: player.score, gained, segments: racer?.segments ?? 0, place: racer?.place ?? 0 };
      player.score += gained;
      if (racer) addStats(player.stats, racer.stats);
      return row;
    });
    this.room.setPhase(new ResultsPhase(this.room, rows));
  }

  view() { return { grid: this.#race.racers.map(({ id }) => id), goTick: this.#race.sim.goTick }; }

  dispose() { this.#race.dispose(); }
}
