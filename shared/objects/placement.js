import { basisQuat, clamp } from '../math/vec.js';
import { frameAt, onFrame } from '../track/frames.js';
import { upright } from '../track/Layout.js';
import { findObject } from './catalog.js';

const START_CLEAR = 13; // começo livre: é onde os carros saem do checkpoint
const END_CLEAR = 16; // fim livre: é onde eles renascem
const SPACING = 9; // distância mínima entre dois objetos do mesmo trecho (m)

const round = (value) => Math.round(value * 10) / 10;

// Ajusta o lugar pedido para dentro da pista. Objetos largos ficam sempre no centro (x = lado do ventilador).
export function snap(segment, type, s, x) {
  const at = round(clamp(s, 0, segment.length));
  const frame = frameAt(segment.frames, at);
  const margin = Math.min(1.4, (frame.to - frame.from) / 2);
  return { type, s: at, x: findObject(type).wide ? (x < 0 ? -1 : 1) : round(clamp(x, frame.from + margin, frame.to - margin)) };
}

// Por que o objeto não pode ficar ali (texto para o jogador), ou null se pode.
export function placementError(segment, { type, s }) {
  if (!findObject(type)) return 'Objeto desconhecido';
  if (s < START_CLEAR || s > segment.length - END_CLEAR) return 'Muito perto do checkpoint';
  const near = segment.frames.filter((f) => Math.abs(f.s - s) < 3.5);
  if (near.some((f) => f.open)) return 'Aqui não tem chão';
  if (near.some((f) => !upright(f))) return 'A pista é inclinada demais aqui';
  if (segment.entry.objects.some((other) => Math.abs(other.s - s) < SPACING)) return 'Muito perto de outro objeto';
  return null;
}

// Lugar do objeto no mundo.
export function objectPose(segment, { type, s, x }) {
  const frame = frameAt(segment.frames, s);
  const lateral = findObject(type).wide ? (frame.from + frame.to) / 2 : x;
  return {
    position: onFrame(frame, lateral, 0),
    rotation: basisQuat(frame.right, frame.up, frame.forward),
    half: (frame.to - frame.from) / 2,
  };
}
