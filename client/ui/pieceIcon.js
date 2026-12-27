import { localPiece, onFrame } from '#shared/track/frames.js';

const cache = new Map();

// Miniatura do trecho em SVG, desenhada a partir da própria pista (vista de trás e do alto).
export function pieceIcon(id, flip, slope = 0) {
  const key = `${id}:${flip}:${slope}`;
  if (!cache.has(key)) cache.set(key, draw(localPiece(id, flip, slope).frames));
  return cache.get(key);
}

function draw(frames) {
  const project = (p) => [p.x * 0.88 - p.z * 0.5, -p.y * 1.05 + p.z * 0.42 + p.x * 0.3, p.z * 0.8 - p.x * 0.3];
  const quads = [];
  for (let i = 0; i < frames.length - 1; i++) {
    const [a, b] = [frames[i], frames[i + 1]];
    if (a.open || b.open) continue;
    const corners = [onFrame(a, a.from, 0), onFrame(a, a.to, 0), onFrame(b, b.to, 0), onFrame(b, b.from, 0)].map(project);
    quads.push({ corners, depth: corners.reduce((sum, c) => sum + c[2], 0), turbo: a.turbo, light: 0.55 + 0.45 * Math.abs(a.up.y) });
  }
  quads.sort((a, b) => a.depth - b.depth);
  const all = quads.flatMap(({ corners }) => corners);
  const [xs, ys] = [all.map((c) => c[0]), all.map((c) => c[1])];
  const [x, y] = [Math.min(...xs) - 3, Math.min(...ys) - 3];
  const [w, h] = [Math.max(...xs) + 3 - x, Math.max(...ys) + 3 - y];
  const shapes = quads.map(({ corners, turbo, light }) => {
    const d = corners.map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`).join(' ');
    return `<polygon points="${d}" fill="${turbo ? '#ffb200' : 'currentColor'}" stroke="#10132a" stroke-width="0.5" opacity="${light.toFixed(2)}"/>`;
  });
  return `<svg viewBox="${x} ${y} ${w} ${h}" aria-hidden="true">${shapes.join('')}</svg>`;
}
