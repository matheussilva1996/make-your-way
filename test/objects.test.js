import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPhysics } from '../shared/physics/colliders.js';
import { Simulation } from '../shared/physics/Simulation.js';
import { Layout } from '../shared/track/Layout.js';
import { OBJECTS } from '../shared/objects/catalog.js';
import { placementError, snap } from '../shared/objects/placement.js';
import { usePower } from '../shared/physics/powers.js';
import { length } from '../shared/math/vec.js';
import { autopilot } from '../server/game/driver.js';

await loadPhysics();
const GAS = { steer: 0, gas: 1, brake: 0, use: 0 };

// Carro solto a 25 m/s contra o objeto, no meio de uma reta aberta.
function hit(type, x = 0, ticks = 130, offset = 0) {
  const layout = new Layout([{ piece: 'reta', flip: false }, { piece: 'reta-turbo', flip: false, objects: type ? [{ type, s: 36, x }] : [] }]);
  const sim = new Simulation(layout);
  sim.rewind(offset);
  const car = sim.addCar('a');
  car.place(layout.spawn(1, 0), 1);
  car.body.setLinvel({ x: 0, y: 0, z: -25 }, true);
  const seen = { events: new Set(), side: 0, high: 0, top: 0, slowest: 99, spin: 0 };
  for (let i = 0; i < ticks; i++) {
    car.input = GAS;
    sim.step();
    for (const event of sim.events) seen.events.add(event.type);
    seen.side = Math.max(seen.side, Math.abs(car.position.x));
    seen.high = Math.max(seen.high, car.position.y - 60);
    seen.top = Math.max(seen.top, length(car.velocity));
    seen.slowest = Math.min(seen.slowest, length(car.velocity));
    seen.spin = Math.max(seen.spin, Math.abs(car.spin.y));
  }
  return seen;
}

test('sem objeto, o carro segue reto', () => {
  const free = hit(null);
  assert.ok(free.side < 0.2 && free.high < 1);
});
test('borracha joga para fora', () => {
  const seen = hit('borracha', 1);
  assert.ok(seen.events.has('bounce'));
  assert.ok(seen.side > 5, `só ${seen.side} m para o lado`);
});
test('ventilador sopra para o lado contrário', () => assert.ok(hit('ventilador', 1).side > 2));
test('ventilador sem mureta: contraesterçando dá para passar; com mureta ele sopra mais forte', () => {
  const cross = (x, cruise) => {
    const objects = [{ type: 'ventilador', s: 36, x }];
    const sim = new Simulation(new Layout([{ piece: 'reta', flip: false, objects }, { piece: 'reta', flip: false }], { walls: 'nenhuma' }));
    const car = sim.addCar('a');
    car.place(sim.layout.spawn(0, 0), 0);
    for (let i = 0; i < 60 * 20; i++) {
      car.input = autopilot(sim, car, { cruise });
      sim.step();
      const { segment, s } = sim.locate(car);
      if (car.position.y < 55) return false;
      if (segment === 2 && s > 20) return true;
    }
    return false;
  };
  for (const x of [-1, 1]) for (const cruise of [26, 60]) assert.ok(cross(x, cruise), `lado ${x} a ${cruise} m/s`);
  const { wind, open } = OBJECTS.find(({ id }) => id === 'ventilador');
  assert.ok(open.wind < wind);
});
test('fogo queima só quando aceso', () => {
  const results = Array.from({ length: 12 }, (_, i) => hit('fogo', 0, 110, i * 15).events.has('burn'));
  assert.ok(results.includes(true) && results.includes(false));
});
test('mola joga para o alto', () => assert.ok(hit('mola').high > 2.5));
test('turbo acelera', () => assert.ok(hit('turbo').top > hit(null).top + 3));
test('óleo faz rodar', () => assert.ok(hit('oleo').spin > 2.5));
for (const type of ['barra', 'parede', 'martelo']) {
  test(`${type} bate no carro em algum momento`, () => {
    const worst = Math.max(...Array.from({ length: 10 }, (_, i) => hit(type, 0, 130, i * 23).side));
    assert.ok(worst > 3, `só ${worst} m`);
  });
}
test('no gelo o carro vira muito menos', () => {
  const turn = (objects) => {
    const sim = new Simulation(new Layout([{ piece: 'reta-turbo', flip: false, objects }]));
    const car = sim.addCar('a');
    car.place(sim.layout.spawn(0, 0), 0);
    car.body.setLinvel({ x: 0, y: 0, z: -25 }, true);
    let entry = null;
    for (let i = 0; i < 100; i++) {
      const s = sim.locate(car);
      const inside = s.segment === 1 && s.s > 24 && s.s < 34;
      car.input = { ...GAS, steer: inside ? 1 : 0 };
      if (inside) entry ??= car.position.x;
      sim.step();
      if (s.segment === 1 && s.s >= 34) return Math.abs(car.velocity.x);
    }
    return 0;
  };
  const dry = turn([]);
  const ice = turn([{ type: 'gelo', s: 29, x: 1 }]);
  assert.ok(ice < dry * 0.5, `seco ${dry}, gelo ${ice}`);
});

test('objeto não pode ficar no checkpoint, no buraco nem em cima de outro', () => {
  const layout = new Layout([{ piece: 'salto', flip: false }, { piece: 'reta', flip: false, objects: [{ type: 'gelo', s: 30, x: 1 }] }, { piece: 'loop', flip: false }]);
  const [, jump, straight, loop] = layout.segments;
  assert.match(placementError(straight, snap(straight, 'fogo', 2, 0)), /checkpoint/);
  assert.match(placementError(straight, snap(straight, 'fogo', 33, 0)), /outro objeto/);
  assert.match(placementError(jump, snap(jump, 'fogo', 50, 0)), /chão/);
  assert.match(placementError(loop, snap(loop, 'fogo', loop.length / 2, 0)), /inclinada/);
  assert.equal(placementError(straight, snap(straight, 'fogo', 44, 2)), null);
  for (const { id } of OBJECTS) assert.equal(placementError(straight, snap(straight, id, 44, 99)), null);
});

test('onda de choque empurra quem está perto e carros se empurram na batida', () => {
  const sim = new Simulation(new Layout([{ piece: 'reta-turbo', flip: false }]));
  const [a, b] = ['a', 'b'].map((id, i) => { const car = sim.addCar(id); car.place(sim.layout.spawn(0, i), 0); return car; });
  for (let i = 0; i < 20; i++) sim.step();
  a.item = 'onda';
  usePower(a, [a, b]);
  assert.ok(length(b.velocity) > 8);
  assert.ok(length(a.velocity) < 1);
  // batida: a atropela b de lado
  a.body.setLinvel({ x: -18, y: 0, z: 0 }, true);
  b.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  let shoved = 0;
  for (let i = 0; i < 30; i++) { sim.step(); shoved = Math.min(shoved, b.velocity.x); }
  assert.ok(shoved < -5, `b só pegou ${shoved} m/s`);
});
