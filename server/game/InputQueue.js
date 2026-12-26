import { NO_INPUT } from '../../shared/physics/Car.js';
import { unpackInput } from '../../shared/protocol.js';

const MAX = 10; // comandos guardados; além disso o jogador está adiantado e os velhos são pulados
const KEEP = 3;
const PATIENCE = 20; // passos repetindo o último comando quando a rede atrasa

// Comandos de um jogador esperando a vez: um por passo de física.
export class InputQueue {
  ack = 0; // número do último comando usado (o navegador refaz os que vieram depois)
  #queue = [];
  #last = NO_INPUT;
  #missing = 0;

  push(first, rows) {
    if (!Number.isInteger(first) || !Array.isArray(rows)) return;
    rows.slice(0, 30).forEach((row, i) => {
      const input = unpackInput(row);
      if (input) this.#queue.push({ seq: first + i, input });
    });
    if (this.#queue.length <= MAX) return;
    const dropped = this.#queue.splice(0, this.#queue.length - KEEP);
    if (dropped.some(({ input }) => input.use)) this.#queue[0].input.use = 1;
  }

  next() {
    const entry = this.#queue.shift();
    if (entry) {
      this.ack = entry.seq;
      this.#last = entry.input;
      this.#missing = 0;
      return entry.input;
    }
    this.#missing += 1;
    return this.#missing > PATIENCE ? NO_INPUT : { ...this.#last, use: 0 };
  }
}
