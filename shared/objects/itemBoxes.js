import { frameAt, onFrame } from '../track/frames.js';

const EVERY = 2; // uma fileira de caixas a cada tantos trechos

// Lugares das caixas "?" (poderes): três lado a lado logo depois da entrada do trecho.
export const itemBoxes = (layout) => layout.segments.flatMap((segment, k) => {
  if (k === 0 || k % EVERY !== 0) return [];
  const frame = frameAt(segment.frames, 8);
  return [-3.6, 0, 3.6].map((x) => onFrame(frame, x, 0.9));
});
