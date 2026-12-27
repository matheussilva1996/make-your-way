import { TICK_RATE } from '../../../shared/config/game.js';
import { placementError, snap } from '../../../shared/objects/placement.js';
import { botMove } from '../bots.js';
import { Layout } from '../../../shared/track/Layout.js';
import { PIECES } from '../../../shared/track/pieces/index.js';
import { dealHand, fitsAny, hasRoom, options, pick } from '../hands.js';
import { RacePhase } from './RacePhase.js';

const thinking = () => Math.round((1 + Math.random() * 2) * TICK_RATE);

// Montagem: todos ao mesmo tempo escolhem um trecho (que entra no fim da pista na hora) e depois um objeto
// para pôr em qualquer lugar dela. Termina quando todos terminam ou acaba o tempo.
export class BuildPhase {
  name = 'build';
  #turns = new Map(); // id -> { step: 'piece' | 'object' | 'done', hand }
  #ticks;
  #before = []; // a pista como estava no começo da rodada

  constructor(room) {
    this.room = room;
    this.#ticks = room.config.buildSeconds * TICK_RATE;
  }

  enter() {
    this.room.rollWeather();
    // Pista encurralada (nada mais cabe): tira os últimos trechos até abrir espaço.
    while (this.room.layout.count && !hasRoom(this.room.layout)) this.#rebuild(this.room.layout.toJSON().slice(0, -1));
    this.#before = structuredClone(this.room.layout.toJSON());
    for (const player of this.room.online) this.#deal(player);
  }

  #rebuild(entries) { this.room.layout = new Layout(entries, { walls: this.room.walls, wet: this.room.wet }); }

  joined(player) { if (!this.#turns.has(player.id)) this.#deal(player); }

  #deal(player) { this.#turns.set(player.id, { step: 'piece', hand: dealHand(this.room.layout), wait: thinking() }); }

  tick() {
    this.#ticks -= 1;
    this.#playBots();
    const waiting = this.room.online.filter((p) => this.#turns.get(p.id).step !== 'done');
    if (this.#ticks <= 0) for (const player of waiting) this.#autoFinish(player);
    if (waiting.length === 0 || this.#ticks <= 0) this.room.setPhase(new RacePhase(this.room));
  }

  // Cada bot "pensa" um pouco antes de escolher, para dar para acompanhar.
  #playBots() {
    for (const bot of this.room.bots) {
      const turn = this.#turns.get(bot.id);
      if (turn.step === 'done' || --turn.wait > 0) continue;
      turn.wait = thinking();
      this.receive(bot, botMove(this.room.layout, turn));
    }
  }

  receive(player, message) {
    const turn = this.#turns.get(player.id);
    if (message.t === 'piece' && turn.step === 'piece') this.#addPiece(player, turn, message.id, Boolean(message.flip), Math.sign(message.slope) || 0);
    else if (message.t === 'object' && turn.step === 'object') this.#addObject(player, turn, message);
    else if (message.t === 'skip' && turn.step === 'object') this.#next(turn, 'done');
  }

  #addPiece(player, turn, id, flip, slope) {
    const { layout } = this.room;
    if (!turn.hand.pieces.includes(id)) return;
    const { problem } = layout.check(id, flip, slope);
    if (problem === 'bate' && !player.bot) { this.#crash(player); return; }
    if (problem) {
      if (!turn.hand.pieces.some((p) => fitsAny(layout, p))) turn.hand = dealHand(layout);
      player.send({ t: 'refused', reason: 'Aí fica alto ou baixo demais. Gire a peça ou escolha outra.' });
      this.room.changed();
      return;
    }
    layout.add({ piece: id, flip, slope, owner: player.id });
    this.#next(turn, 'object');
    this.#makeRoom(player);
  }

  // Depois de um encaixe: quem ficou sem nenhuma opção ganha outras; se nada mais cabe, a rodada recomeça.
  #makeRoom(player) {
    const waiting = [...this.#turns.values()].filter((t) => t.step === 'piece');
    if (!waiting.length) return;
    const { layout } = this.room;
    if (!hasRoom(layout)) { this.#crash(player); return; }
    for (const turn of waiting) if (!turn.hand.pieces.some((p) => fitsAny(layout, p))) turn.hand = dealHand(layout);
  }

  // A pista bateu nela mesma: saem os trechos e objetos desta rodada, de todos, e a montagem recomeça.
  #crash(player) {
    this.#rebuild(structuredClone(this.#before));
    this.#ticks = this.room.config.buildSeconds * TICK_RATE;
    for (const other of this.room.online) this.#deal(other);
    this.room.broadcast({ t: 'crash', name: player.name });
    this.room.changed();
  }

  #addObject(player, turn, { id, segment, s, x }) {
    const target = this.room.layout.segments[segment];
    if (!turn.hand.objects.includes(id) || !target || segment < 1 || !Number.isFinite(s) || !Number.isFinite(x)) return;
    const placed = snap(target, id, s, x);
    const error = placementError(target, placed);
    if (error) { player.send({ t: 'refused', reason: error }); return; }
    target.entry.objects.push({ ...placed, owner: player.id });
    this.#next(turn, 'done');
  }

  #next(turn, step) {
    turn.step = step;
    this.room.changed();
  }

  // Acabou o tempo: quem não escolheu trecho ganha um da própria mão, sem objeto.
  #autoFinish(player) {
    const { layout } = this.room;
    const turn = this.#turns.get(player.id);
    if (turn.step === 'piece') {
      const from = (ids) => ids.flatMap((piece) => options(layout, piece).map((turned) => ({ piece, ...turned })));
      const choices = from(turn.hand.pieces);
      const choice = pick(choices.length ? choices : from(PIECES.map(({ id }) => id)));
      if (choice) layout.add({ ...choice, owner: player.id });
    }
    turn.step = 'done';
  }

  view(player) {
    const { step, hand } = this.#turns.get(player.id);
    return {
      seconds: Math.ceil(this.#ticks / TICK_RATE), step, hand,
      steps: Object.fromEntries([...this.#turns].map(([id, turn]) => [id, turn.step])),
    };
  }
}
