import { TICK_RATE } from '../../../shared/config/game.js';
import { placementError, snap } from '../../../shared/objects/placement.js';
import { botMove } from '../bots.js';
import { dealHand, pick } from '../hands.js';
import { RacePhase } from './RacePhase.js';

const thinking = () => Math.round((1 + Math.random() * 2) * TICK_RATE);

// Montagem: todos ao mesmo tempo escolhem um trecho (que entra no fim da pista na hora) e depois um objeto
// para pôr em qualquer lugar dela. Termina quando todos terminam ou acaba o tempo.
export class BuildPhase {
  name = 'build';
  #turns = new Map(); // id -> { step: 'piece' | 'object' | 'done', hand }
  #ticks;

  constructor(room) {
    this.room = room;
    this.#ticks = room.config.buildSeconds * TICK_RATE;
  }

  enter() { for (const player of this.room.online) this.#deal(player); }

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
    if (message.t === 'piece' && turn.step === 'piece') this.#addPiece(player, turn, message.id, Boolean(message.flip));
    else if (message.t === 'object' && turn.step === 'object') this.#addObject(player, turn, message);
    else if (message.t === 'skip' && turn.step === 'object') this.#next(turn, 'done');
  }

  #addPiece(player, turn, id, flip) {
    const { layout } = this.room;
    if (!turn.hand.pieces.includes(id)) return;
    if (!layout.fits(id, flip)) { // outro jogador encaixou primeiro e agora não cabe
      if (!turn.hand.pieces.some((p) => layout.fits(p, false) || layout.fits(p, true))) turn.hand = dealHand(layout);
      player.send({ t: 'refused', reason: 'Não cabe aí. Tente espelhar ou outro trecho.' });
      this.room.changed();
      return;
    }
    layout.add({ piece: id, flip, owner: player.id });
    this.#next(turn, 'object');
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
      const options = turn.hand.pieces.flatMap((piece) => [false, true].map((flip) => ({ piece, flip }))).filter(({ piece, flip }) => layout.fits(piece, flip));
      layout.add({ ...(pick(options) ?? { piece: 'reta', flip: false }), owner: player.id });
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
