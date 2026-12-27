import { basisQuat, vec, UP } from '../math/vec.js';
import { localPiece, placeFrames, onFrame, frameAt } from './frames.js';
import { START, FINISH } from './pieces/index.js';

const BASE_Y = 60; // altura da largada sobre o mar
const HEIGHT = [22, 150]; // faixa de altura em que a pista pode passar
const CLEAR = { side: 14, up: 9 }; // folga entre dois trechos (m)
const SKIP = 22; // metros ao redor da emenda que não contam como batida entre trechos

// A pista montada: a largada mais um trecho por escolha. Servidor e navegador montam a mesma a partir da lista.
export class Layout {
  segments = [];

  // walls: 'trecho' (como cada trecho foi desenhado), 'todas' ou 'nenhuma'.
  // wet: pista molhada.
  constructor(entries = [], { walls = 'trecho', wet = false } = {}) {
    this.walls = walls;
    this.wet = wet;
    this.#append({ piece: START.id, flip: false, objects: [] });
    for (const entry of entries) this.add(entry);
  }

  get count() { return this.segments.length - 1; } // trechos que valem ponto
  get last() { return this.segments.at(-1); }

  // Lista enxuta para mandar pela rede.
  toJSON() { return this.segments.slice(1).map(({ entry }) => entry); }

  add(entry) { return this.#append({ objects: [], ...entry }); }

  // Trecho no lugar onde entraria, sem encaixar, e o problema dele: null, 'altura' (sai da faixa permitida) ou
  // 'bate' (cruza a pista, ou não deixa lugar para a chegada).
  check(piece, flip, slope = 0) {
    const segment = this.#place({ piece, flip, slope, objects: [] });
    return { segment, problem: this.#problem(segment) };
  }

  fits(piece, flip, slope = 0) { return this.check(piece, flip, slope).problem === null; }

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

  #place(entry, origin = this.last?.exit ?? { p: vec(0, BASE_Y, 0), heading: 0 }) {
    const local = localPiece(entry.piece, entry.flip, entry.slope);
    let frames = placeFrames(local, origin.p, origin.heading);
    if (this.walls !== 'trecho') frames = frames.map((f) => ({ ...f, rail: this.walls === 'todas' ? 'both' : 'none' }));
    const xs = frames.map((f) => f.p.x);
    const zs = frames.map((f) => f.p.z);
    const lowest = Math.min(...frames.map((f) => f.p.y));
    return {
      entry, frames, length: local.length, piece: local.piece, lowest, traffic: trafficOf(local),
      box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
      exit: { p: frames.at(-1).p, heading: origin.heading + local.exit.heading },
    };
  }

  #problem(segment) {
    if (segment.lowest < HEIGHT[0] || Math.max(...segment.frames.map((f) => f.p.y)) > HEIGHT[1]) return 'altura';
    if (this.#hits(segment, this.segments)) return 'bate';
    const finish = this.#place({ piece: FINISH.id, flip: false, objects: [] }, segment.exit);
    return this.#hits(finish, [...this.segments, segment]) ? 'bate' : null;
  }

  // O trecho cruza algum dos outros? As emendas não contam.
  #hits({ frames, box }, others) {
    const joint = frames[0].p;
    const far = (p) => Math.hypot(p.x - joint.x, p.z - joint.z) > SKIP;
    const near = others.filter(({ box: o }) => o[0] < box[1] + CLEAR.side && o[1] > box[0] - CLEAR.side
      && o[2] < box[3] + CLEAR.side && o[3] > box[2] - CLEAR.side);
    if (!near.length) return false;
    const mine = frames.filter((f, i) => i % 3 === 0 && far(f.p));
    return near.some((other) => other.frames.some((f, i) => i % 3 === 0 && far(f.p)
      && mine.some((m) => Math.abs(m.p.y - f.p.y) < CLEAR.up && Math.hypot(m.p.x - f.p.x, m.p.z - f.p.z) < CLEAR.side)));
  }
}

// Carros que já vêm no trecho (rotatória): andam no meio dele, longe das emendas.
function trafficOf({ piece, length }) {
  if (!piece.traffic) return [];
  const { cars, speed, margin, lanes } = piece.traffic;
  const [from, to] = [margin, length - margin];
  return Array.from({ length: cars }, (_, i) => ({ type: 'transito', from, to, speed, offset: ((to - from) * i) / cars, x: lanes[i % lanes.length] }));
}

export const upright = (frame) => frame.up.y > 0.8 && frame.up.y <= UP.y + 1e-6;
