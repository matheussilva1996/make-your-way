import { TICK_RATE } from '../../../shared/config/game.js';
import { awards } from '../awards.js';
import { BuildPhase } from './BuildPhase.js';

const FINAL_SECONDS = 90; // o pódio espera o anfitrião, mas não para sempre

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

  // A gravação é grande: vai uma vez só, fora do estado da sala.
  enter() { if (this.#replay) this.room.broadcast(this.#replay); }
  joined(player) { if (this.#replay) player.send(this.#replay); }

  get #replay() { return this.final && this.room.bestCrash ? { t: 'replay', ...this.room.bestCrash } : null; }

  tick() { if (--this.#ticks <= 0) this.#next(); }

  receive(player, { t }) { if (t === 'next' && player === this.room.host) this.#next(); }

  #next() {
    if (this.final) { this.room.reset(); return; }
    this.room.round += 1;
    this.room.setPhase(new BuildPhase(this.room));
  }

  view() { return { rows: this.rows, final: this.final, awards: this.final ? awards(this.room.players, this.room.bestCrash) : [], seconds: Math.ceil(this.#ticks / TICK_RATE) }; }
}
