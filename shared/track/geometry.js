import { addScaled } from '../math/vec.js';
import { onFrame } from './frames.js';

const THICKNESS = 0.7;
const RAIL = { width: 0.4, height: 1.05 };
const COLUMNS = 4; // divisões na largura, para a pista torcida ficar lisa

// Malha simples: a mesma serve para a colisão e para o desenho.
class MeshData {
  positions = [];
  uvs = [];
  indices = [];

  vertex(p, u = 0, v = 0) {
    this.positions.push(p.x, p.y, p.z);
    this.uvs.push(u, v);
    return this.positions.length / 3 - 1;
  }

  quad(a, b, c, d) { this.indices.push(a, b, c, a, c, d); }

  get empty() { return this.indices.length === 0; }
}

// Junta amostras seguidas em faixas contínuas, cortando nos buracos.
function strips(frames, accept) {
  const list = [];
  let strip = null;
  for (const frame of frames) {
    if (frame.open || !accept(frame)) { strip = null; continue; }
    if (!strip) { strip = []; list.push(strip); }
    strip.push(frame);
  }
  return list.filter((s) => s.length > 1);
}

// Estica um corte (lista de pontos [x, y] em volta, no sentido horário visto de trás) ao longo da faixa.
// open: sem a primeira face (o tampo da laje, que já é o piso; repetido, ele furaria o piso onde a pista torce).
function extrude(mesh, strip, section, open = false) {
  const rings = strip.map((frame) => section(frame).map(([x, y]) => mesh.vertex(onFrame(frame, x, y), x, frame.s)));
  const n = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = open ? 1 : 0; j < n; j++) {
      const k = (j + 1) % n;
      mesh.quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]);
    }
  }
  for (const [ring, reverse] of [[rings[0], true], [rings.at(-1), false]]) {
    for (let j = 1; j < n - 1; j++) mesh.indices.push(ring[0], ...(reverse ? [ring[j + 1], ring[j]] : [ring[j], ring[j + 1]]));
  }
}

const hasRail = (side) => (frame) => frame.rail === 'both' || frame.rail === side;

// Piso (só o tampo), laje (lados e fundo) e muretas de um trecho.
export function segmentMeshes({ frames, piece }) {
  const deck = new MeshData();
  const slab = new MeshData();
  const rails = new MeshData();
  for (const strip of strips(frames, () => true)) {
    const rows = strip.map((frame) => Array.from({ length: COLUMNS + 1 }, (_, c) => {
      const x = frame.from + (frame.to - frame.from) * (c / COLUMNS);
      return deck.vertex(onFrame(frame, x, 0), x, frame.s);
    }));
    for (let i = 0; i < rows.length - 1; i++) {
      for (let c = 0; c < COLUMNS; c++) deck.quad(rows[i][c], rows[i][c + 1], rows[i + 1][c + 1], rows[i + 1][c]);
    }
    extrude(slab, strip, (f) => [[f.from, 0], [f.to, 0], [f.to, -THICKNESS], [f.from, -THICKNESS]], true);
  }
  for (const [side, edge, dir] of [['left', (f) => f.from, 1], ['right', (f) => f.to, -1]]) {
    for (const strip of strips(frames, hasRail(side))) {
      extrude(rails, strip, (f) => {
        const [a, b] = [edge(f), edge(f) + dir * RAIL.width].sort((x, y) => x - y);
        return [[a, RAIL.height], [b, RAIL.height], [b, -0.1], [a, -0.1]];
      });
    }
  }
  if (piece.wall) endWall(rails, frames.at(-1));
  return { deck, slab, rails };
}

function endWall(mesh, frame) {
  const near = { ...frame, p: addScaled(frame.p, frame.forward, -0.6) };
  extrude(mesh, [near, frame], (f) => [[f.from, 2.4], [f.to, 2.4], [f.to, -0.1], [f.from, -0.1]]);
}
