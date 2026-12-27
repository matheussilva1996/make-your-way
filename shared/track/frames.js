import { add, addScaled, cross, dot, length, normalize, reject, rotate, scale, sub, vec, yawQuat } from '../math/vec.js';
import { TrackBuilder } from './TrackBuilder.js';
import { findPiece } from './pieces/index.js';

const cache = new Map();

// Trecho no próprio espaço (começa na origem, olha para -z): amostras com os eixos prontos.
const SLOPE = 12; // quanto uma curva girada sobe ou desce (m)

export function localPiece(id, flip, slope = 0) {
  const piece = findPiece(id);
  const tilt = piece.turns ? Math.sign(slope) : 0;
  const key = `${id}:${flip ? 1 : 0}:${tilt}`;
  if (!cache.has(key)) cache.set(key, buildPiece(piece, flip, tilt * SLOPE));
  return cache.get(key);
}

const mirror = (v) => vec(-v.x, v.y, v.z);
const SWAP = { left: 'right', right: 'left' };

function buildPiece(piece, flip, dy) {
  const builder = new TrackBuilder();
  piece.build(builder, dy);
  let { samples } = builder;
  let { heading } = builder;
  if (flip) {
    heading = -heading;
    samples = samples.map((s) => ({
      ...s, p: mirror(s.p), up: mirror(s.up), heading: -s.heading, from: -s.to, to: -s.from, rail: SWAP[s.rail] ?? s.rail,
    }));
  }
  const last = samples.length - 1;
  let distance = 0;
  const frames = samples.map((sample, i) => {
    const flat = vec(-Math.sin(sample.heading), 0, -Math.cos(sample.heading));
    const forward = i === 0 || i === last ? flat : normalize(sub(samples[i + 1].p, samples[i - 1].p));
    const up = normalize(reject(sample.up, forward));
    if (i > 0) distance += length(sub(sample.p, samples[i - 1].p));
    return { ...sample, s: distance, forward, up, right: cross(forward, up) };
  });
  for (const [at, size] of piece.turbo ?? []) {
    for (const frame of frames) if (frame.s >= at && frame.s <= at + size) frame.turbo = true;
  }
  return { piece, frames, length: distance, exit: { p: samples[last].p, heading } };
}

// Leva o trecho para o lugar dele no mundo.
export function placeFrames(local, origin, heading) {
  const q = yawQuat(heading);
  return local.frames.map((f) => ({
    ...f, p: add(origin, rotate(q, f.p)), forward: rotate(q, f.forward), up: rotate(q, f.up), right: rotate(q, f.right),
  }));
}

// Quadro na distância s, interpolado entre as amostras.
export function frameAt(frames, s) {
  let i = 1;
  while (i < frames.length - 1 && frames[i].s < s) i++;
  const a = frames[i - 1];
  const b = frames[i];
  const t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1)));
  const mix = (x, y) => add(scale(x, 1 - t), scale(y, t));
  const forward = normalize(mix(a.forward, b.forward));
  const up = normalize(reject(mix(a.up, b.up), forward));
  return {
    p: mix(a.p, b.p), forward, up, right: cross(forward, up), s,
    from: a.from + (b.from - a.from) * t, to: a.to + (b.to - a.to) * t, open: a.open || b.open, guide: b.guide,
  };
}

// Amostra mais perto de um ponto, com a posição lateral (x) e a altura (y) em relação a ela.
export function nearest(frames, point) {
  let best = null;
  let bestDistance = Infinity;
  for (const frame of frames) {
    const d = sub(point, frame.p);
    const distance = dot(d, d);
    if (distance < bestDistance) { best = frame; bestDistance = distance; }
  }
  const d = sub(point, best.p);
  return { frame: best, x: dot(d, best.right), y: dot(d, best.up), distance2: bestDistance, s: best.s + dot(d, best.forward) };
}

export const onFrame = (frame, x, y) => addScaled(addScaled(frame.p, frame.right, x), frame.up, y);

export const hasRail = ({ rail }, side) => rail === 'both' || rail === side;
