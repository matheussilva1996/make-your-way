// Todo trecho precisa dar para passar largando parado do checkpoint, sozinho, nas duas mãos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPhysics } from '../shared/physics/colliders.js';
import { Simulation } from '../shared/physics/Simulation.js';
import { Layout } from '../shared/track/Layout.js';
import { PIECES, variants } from '../shared/track/pieces/index.js';
import { segmentMeshes } from '../shared/track/geometry.js';
import { dot, length, sub } from '../shared/math/vec.js';
import { autopilot } from '../server/game/driver.js';

await loadPhysics();

function run(piece, flip, lane = 0, slope = 0, walls = 'trecho') {
  const layout = new Layout([{ piece: piece.id, flip, slope }], { walls });
  const sim = new Simulation(layout);
  const car = sim.addCar('a');
  car.place(layout.spawn(0, 0), 0);
  const end = sim.segments[1].frames.at(-1);
  let top = 0;
  for (let i = 0; i < 60 * 45; i++) {
    car.input = autopilot(sim, car, { lane });
    sim.step();
    top = Math.max(top, length(car.velocity));
    const d = sub(car.position, end.p);
    if (dot(d, end.forward) > 0 && Math.abs(dot(d, end.right)) < 8 && Math.abs(d.y) < 6) return { ok: true, time: i / 60, top };
    if (car.position.y < sim.segments[1].lowest - 10) return { ok: false, why: 'caiu', time: i / 60, top, at: sim.locate(car).s };
  }
  return { ok: false, why: 'tempo', top, at: sim.locate(car).s };
}

for (const piece of PIECES) {
  test(`${piece.id}: dá para completar`, () => {
    for (const { flip, slope } of variants(piece.id)) for (const lane of [0, 1.5]) {
      const result = run(piece, flip, lane, slope);
      if (process.env.VERBOSE) console.log(piece.id, flip, slope, lane, JSON.stringify(result));
      assert.ok(result.ok, JSON.stringify({ flip, slope, lane, ...result }));
    }
  });

  test(`${piece.id}: dá para completar sem paredes e com paredes em tudo`, () => {
    for (const walls of ['nenhuma', 'todas']) for (const flip of [false, true]) {
      const result = run(piece, flip, 0, 0, walls);
      assert.ok(result.ok, JSON.stringify({ walls, flip, ...result }));
    }
  });

  test(`${piece.id}: não cruza a própria pista`, () => {
    for (const { flip, slope } of variants(piece.id)) {
      const { segments: [, { frames }] } = new Layout([{ piece: piece.id, flip, slope }]);
      const crossing = frames.some((a) => frames.some((b) => b.s - a.s > 40 && !a.guide && !b.guide // o loop passa por si de propósito
        && Math.abs(a.p.y - b.p.y) < 9 && Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) < 13));
      assert.ok(!crossing, JSON.stringify({ flip, slope }));
    }
  });

  test(`${piece.id}: começa e termina plano e na largura padrão`, () => {
    const { segments: [, { frames }] } = new Layout([{ piece: piece.id, flip: false }]);
    for (const frame of [frames[0], frames.at(-1)]) {
      assert.ok(frame.up.y > 0.999);
      assert.deepEqual([Math.round(frame.from * 100), Math.round(frame.to * 100)], [-600, 600]);
    }
  });

  test(`${piece.id}: as faces da malha olham para fora`, () => {
    const { segments: [, segment] } = new Layout([{ piece: piece.id, flip: true }]);
    const { deck, slab, rails } = segmentMeshes(segment);
    assert.ok(volume(deck) + volume(slab) > 0); // juntos formam um bloco fechado
    if (!rails.empty) assert.ok(volume(rails) > 0);
  });
}

function volume({ positions: p, indices }) {
  let total = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { const j = indices[i + k] * 3; return [p[j], p[j + 1] - 60, p[j + 2]]; });
    total += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return total / 6;
}
