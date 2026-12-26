import { basisQuat, vec, UP } from '../math/vec.js';
import { localPiece, placeFrames, onFrame, frameAt } from './frames.js';
import { START, FINISH } from './pieces/index.js';

const BASE_Y = 60; // altura da largada sobre o mar
const HEIGHT = [22, 150]; // faixa de altura em que a pista pode passar
const MAX_HEADING = Math.PI / 2 + 0.01; // a pista nunca volta para trás: assim ela não se fecha em si mesma
const CLEAR = { side: 14, up: 9 }; // folga entre dois trechos (m)
const SKIP = 22; // metros ao redor da emenda que não contam como batida entre trechos

// A pista montada: a largada mais um trecho por escolha. Servidor e navegador montam a mesma a partir da lista.
export class Layout {
  segments = [];

  constructor(entries = []) {
    this.#append({ piece: START.id, flip: false, objects: [] });
    for (const entry of entries) this.add(entry);
  }

  get count() { return this.segments.length - 1; } // trechos que valem ponto
  get last() { return this.segments.at(-1); }

  // Lista enxuta para mandar pela rede.
  toJSON() { return this.segments.slice(1).map(({ entry }) => entry); }

  add(entry) { return this.#append({ objects: [], ...entry }); }

  // Trecho no lugar onde entraria, sem encaixar. null se não couber.
  preview(piece, flip) {
    const segment = this.#place({ piece, flip, objects: [] });
    return this.#fits(segment) ? segment : null;
  }

  fits(piece, flip) { return this.preview(piece, flip) !== null; }

  finishSegment() { return this.#place({ piece: FINISH.id, flip: false, objects: [] }); }

  // Lugar de cada carro no grid do checkpoint k (fim do trecho k), do meio para as pontas.
  spawn(k, slot) {
    const { frames, length } = this.segments[k];
    const lane = [0, -1, 1][slot % 3] * 3.4;
    const frame = frameAt(frames, length - 2.6 - Math.floor(slot / 3) * 6);
    return { position: onFrame(frame, lane, 0.75), rotation: basisQuat(frame.right, frame.up, frame.forward) };
  }

  #append(entry) {
    const segment = this.#place(entry);
    this.segments.push(segment);
    return segment;
  }

  #place(entry) {
    const origin = this.last?.exit ?? { p: vec(0, BASE_Y, 0), heading: 0 };
    const local = localPiece(entry.piece, entry.flip);
    const frames = placeFrames(local, origin.p, origin.heading);
    const lowest = Math.min(...frames.map((f) => f.p.y));
    return {
      entry, frames, length: local.length, piece: local.piece, lowest,
      exit: { p: frames.at(-1).p, heading: origin.heading + local.exit.heading },
    };
  }

  #fits({ frames, exit, lowest }) {
    if (Math.abs(exit.heading) > MAX_HEADING) return false;
    if (lowest < HEIGHT[0] || Math.max(...frames.map((f) => f.p.y)) > HEIGHT[1]) return false;
    const joint = frames[0].p;
    const far = (p) => Math.hypot(p.x - joint.x, p.z - joint.z) > SKIP;
    const mine = frames.filter((f, i) => i % 3 === 0 && far(f.p));
    return !this.segments.some((other) => other.frames.some((f, i) => i % 3 === 0 && far(f.p)
      && mine.some((m) => Math.abs(m.p.y - f.p.y) < CLEAR.up && Math.hypot(m.p.x - f.p.x, m.p.z - f.p.z) < CLEAR.side)));
  }
}

export const upright = (frame) => frame.up.y > 0.8 && frame.up.y <= UP.y + 1e-6;
