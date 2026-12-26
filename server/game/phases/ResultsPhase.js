import { TICK_RATE } from '../../../shared/config/game.js';
import { BuildPhase } from './BuildPhase.js';

const FINAL_SECONDS = 60; // o pódio espera o anfitrião, mas não para sempre

// Ranking em barras depois de cada rodada; na última, o pódio.
export class ResultsPhase {
  name = 'results';
  #ticks;

  constructor(room, rows) {
    this.room = room;
    this.rows = rows;
    this.final = room.round >= room.rounds;
    this.#ticks = (this.final ? FINAL_SECONDS : room.config.resultSeconds) * TICK_RATE;
  }

  tick() { if (--this.#ticks <= 0) this.#next(); }

  receive(player, { t }) { if (t === 'next' && player === this.room.host) this.#next(); }

  #next() {
    if (this.final) { this.room.reset(); return; }
    this.room.round += 1;
    this.room.setPhase(new BuildPhase(this.room));
  }

  view() { return { rows: this.rows, final: this.final, seconds: Math.ceil(this.#ticks / TICK_RATE) }; }
}
