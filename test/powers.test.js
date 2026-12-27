// Poderes novos, chuva, prêmios e gravação da melhor batida.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPhysics } from '../shared/physics/colliders.js';
import { Simulation } from '../shared/physics/Simulation.js';
import { POWERS, POWER_IDS } from '../shared/physics/powers.js';
import { packCar, unpackCar } from '../shared/protocol.js';
import { Layout } from '../shared/track/Layout.js';
import { length } from '../shared/math/vec.js';
import { PIECES } from '../shared/track/pieces/index.js';
import { Race } from '../server/game/Race.js';
import { awards } from '../server/game/awards.js';
import { autopilot } from '../server/game/driver.js';

await loadPhysics();
const STILL = { steer: 0, gas: 0, brake: 0, use: 0 };
const track = (pieces, options) => new Layout(pieces.map((piece) => ({ piece, flip: false })), options);

// 'a' atrás e 'b' um trecho à frente, os dois parados.
function chase(item, shield = 0) {
  const sim = new Simulation(track(['reta', 'reta', 'reta']));
  const [a, b] = ['a', 'b'].map((id, i) => { const car = sim.addCar(id); car.place(sim.layout.spawn(i, 0), i); return car; });
  for (let i = 0; i < 30; i++) sim.step();
  b.shield = shield;
  a.item = item;
  a.input = { ...STILL, use: 1 };
  const events = [];
  const run = (steps) => { for (let i = 0; i < steps; i++) { sim.step(); events.push(...sim.events); a.input = STILL; } };
  run(1);
  return { sim, a, b, events, run };
}

test('míssil persegue e acerta quem está à frente; escudo segura', () => {
  const open = chase('missil');
  let top = 0;
  for (let i = 0; i < 120; i++) { open.run(1); top = Math.max(top, open.b.velocity.y); }
  assert.deepEqual(open.events.filter((e) => e.type === 'hit'), [{ type: 'hit', car: 'b', by: 'a', blocked: false }]);
  assert.ok(top > 4);
  assert.equal(open.b.blame.by, 'a');
  assert.ok(open.sim.hazards.empty);
  const safe = chase('missil', 400);
  safe.run(120);
  assert.equal(safe.events.find((e) => e.type === 'hit').blocked, true);
  assert.ok(length(safe.b.velocity) < 1);
});

test('troca inverte lugar e checkpoint; o líder não gasta o poder', () => {
  const { sim, a, b, events } = chase('troca');
  assert.equal(events[0].with, 'b');
  assert.deepEqual([a.checkpoint, b.checkpoint, a.item], [1, 0, null]);
  assert.ok(a.position.z < b.position.z - 30);
  a.item = 'troca';
  a.input = { ...STILL, use: 1 };
  sim.step();
  assert.equal(a.item, 'troca');
  assert.equal(sim.events.length, 0);
});

test('óleo fica na pista, faz rodar quem passa e some depois', () => {
  const { sim, a, b, run } = chase('mancha');
  assert.equal(sim.hazards.spills.length, 1);
  b.place({ position: { ...a.position, z: a.position.z + 25 }, rotation: a.rotation }, 0);
  a.setActive(false);
  b.body.setLinvel({ x: 0, y: 0, z: -22 }, true);
  let spin = 0;
  for (let i = 0; i < 90; i++) { run(1); spin = Math.max(spin, Math.abs(b.spin.y)); }
  assert.ok(spin > 2.5, `girou só ${spin}`);
  run(700);
  assert.equal(sim.hazards.spills.length, 0);
});

test('poderes na pista passam inteiros pelo retrato', () => {
  const { sim, a } = chase('missil');
  sim.hazards.spill(a, sim);
  const copy = new Simulation(sim.layout);
  const packed = JSON.parse(JSON.stringify(sim.hazards.pack()));
  copy.hazards.load(copy.segments, packed);
  assert.deepEqual(copy.hazards.pack(), packed);
  for (const id of POWER_IDS) {
    a.item = id;
    a.shield = 77;
    const { state } = unpackCar(JSON.parse(JSON.stringify(packCar(0, { car: a, status: 'racing' }, 5))));
    assert.deepEqual([state.item, state.shield], [id, 77]);
  }
  assert.ok(Object.values(POWERS).every(({ name, icon }) => name && icon));
});

test('trocado de volta para trás, ninguém ganha o mesmo trecho duas vezes', () => {
  const race = new Race(track(['reta', 'reta', 'reta']), ['a', 'b']);
  const drive = (id, stop) => {
    for (let i = 0; i < 60 * 20 && !stop(); i++) {
      for (const racer of race.racers) racer.car.input = racer.id === id ? autopilot(race.sim, racer.car) : { ...STILL, gas: 0 };
      race.step();
    }
  };
  const [a, b] = race.racers;
  drive('a', () => a.car.checkpoint === 1);
  b.car.item = 'troca';
  b.car.input = { ...STILL, use: 1 };
  race.step();
  assert.deepEqual([a.car.checkpoint, b.car.checkpoint, a.points, b.points], [0, 1, 50, 0]);
  drive('a', () => a.car.checkpoint === 1);
  assert.equal(a.points, 50);
});

test('na chuva o carro faz menos curva', () => {
  const side = (wet) => {
    const sim = new Simulation(track(['reta-turbo'], { wet }));
    const car = sim.addCar('a');
    car.place(sim.layout.spawn(0, 0), 0);
    car.body.setLinvel({ x: 0, y: 0, z: -30 }, true);
    for (let i = 0; i < 40; i++) { car.input = { ...STILL, steer: 1, gas: 1 }; sim.step(); }
    return car.position.x;
  };
  assert.ok(side(true) < side(false) * 0.9, `${side(true)} e ${side(false)}`);
});

test('todo trecho dá para passar na chuva, largando parado', () => {
  const stuck = PIECES.filter(({ id }) => {
    const race = new Race(track([id, 'reta'], { wet: true }), ['a']);
    for (let i = 0; i < 60 * 60 && !race.over; i++) { race.racers[0].car.input = autopilot(race.sim, race.racers[0].car, { skill: 0.9 }); race.step(); }
    const { segments } = race.racers[0];
    race.dispose();
    return segments < 2;
  });
  assert.deepEqual(stuck.map(({ id }) => id), []);
});

test('queda provocada por objeto conta para o sabotador e vira replay', () => {
  const layout = new Layout([{ piece: 'reta', flip: false }, { piece: 'reta-turbo', flip: false, objects: [{ type: 'borracha', s: 36, x: 1, owner: 'b' }] }]);
  const race = new Race(layout, ['a', 'b']);
  const [a, b] = race.racers;
  while (race.sim.frozen) race.step();
  a.car.place(layout.spawn(1, 0), 1);
  a.car.body.setLinvel({ x: 0, y: 0, z: -25 }, true);
  let out;
  for (let i = 0; i < 400; i++) {
    a.car.input = { ...STILL, gas: 1 };
    race.step();
    out ??= race.events.find((e) => e.type === 'out' && e.car === 'a');
  }
  assert.equal(out.by, 'b');
  assert.deepEqual([a.stats.falls, b.stats.sabotage], [1, 1]);
  const clip = race.recorder.finish();
  assert.equal(clip.car, 'a');
  assert.ok(clip.score > 15);
  assert.ok(clip.frames.length > 20 && clip.frames.length < 70, `${clip.frames.length} quadros`);
  assert.ok(clip.frames[0][0] < clip.tick && clip.frames.at(-1)[0] > clip.tick);
});

test('prêmios: maior número leva, empate divide, zero não sai', () => {
  const people = [[1, 3, 0, 2], [2, 3, 1, 0]].map(([id, falls, sabotage, powers]) => ({ id, stats: { falls, sabotage, powers } }));
  assert.deepEqual(awards(people, { car: 2 }).map(({ title, ids }) => [title, ids]),
    [['Mais explosões', [1, 2]], ['Maior sabotador', [2]], ['Mais poderes', [1]], ['Melhor batida', [2]]]);
  assert.deepEqual(awards(people.map((p) => ({ ...p, stats: { falls: 0, sabotage: 0, powers: 0 } })), null), []);
});
