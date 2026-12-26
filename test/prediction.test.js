// O navegador adivinha o que o servidor vai responder. Aqui os dois rodam juntos com atraso de rede simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPhysics } from '../shared/physics/colliders.js';
import { Layout } from '../shared/track/Layout.js';
import { packCar, packInput } from '../shared/protocol.js';
import { length, sub } from '../shared/math/vec.js';
import { InputQueue } from '../server/game/InputQueue.js';
import { Race } from '../server/game/Race.js';
import { Prediction } from '../client/race/Prediction.js';
import { autopilot } from '../server/game/driver.js';

await loadPhysics();

// delay: passos que cada mensagem demora para chegar, em cada sentido. Devolve o tamanho das correções (m).
function online(pieces, delay, ids = ['eu']) {
  const layout = new Layout(pieces.map((piece) => (typeof piece === 'string' ? { piece, flip: false } : piece)));
  const race = new Race(layout, ids);
  const queues = new Map(ids.map((id) => [id, new InputQueue()]));
  const client = new Prediction(layout, ids, 'eu', race.sim.goTick);
  const [up, down] = [[], []];
  const fixes = [];
  for (let i = 0; i < 60 * 40 && !race.over; i++) {
    const input = autopilot(client.sim, client.myCar);
    const seq = client.step(input);
    up.push({ at: i + delay, seq, row: packInput(input) });
    while (up[0]?.at <= i) { const { seq: s, row } = up.shift(); queues.get('eu').push(s, [row]); }
    for (const { id, car } of race.racers) car.input = id === 'eu' ? queues.get(id).next() : autopilot(race.sim, car, { lane: 3 });
    race.step();
    if (i % 2 === 0) down.push({ at: i + delay, snap: JSON.parse(JSON.stringify({ k: race.tick, c: race.racers.map((r, n) => packCar(n, r, queues.get(r.id).ack)) })) });
    while (down[0]?.at <= i) {
      const before = client.myCar.position;
      client.reconcile(down.shift().snap);
      if (client.statuses.get('eu') === 'racing') fixes.push(length(sub(client.myCar.position, before)));
    }
  }
  fixes.sort((a, b) => a - b);
  return { race, typical: fixes[Math.floor(fixes.length / 2)], p95: fixes[Math.floor(fixes.length * 0.95)], worst: fixes.at(-1) };
}

const TRACK = ['curva', 'loop', 'salto', 'parafuso', 'chicane'];

test('com 100 ms de atraso, sozinho na pista, a correção é invisível', () => {
  const { race, typical, p95 } = online(TRACK, 3);
  assert.equal(race.racers[0].place, 1);
  assert.ok(typical < 0.02 && p95 < 0.15, `típica ${typical} m, p95 ${p95} m`);
});

test('com 200 ms e outro carro junto, ainda é pequena', () => {
  const { typical, p95 } = online(TRACK, 6, ['eu', 'outro']);
  assert.ok(typical < 0.05 && p95 < 0.5, `típica ${typical} m, p95 ${p95} m`);
});

test('objetos móveis ficam no mesmo compasso dos dois lados', () => {
  const objects = [{ type: 'barra', s: 32, x: 0 }];
  const { typical, p95 } = online([{ piece: 'reta', flip: false, objects }, 'reta'], 4);
  assert.ok(typical < 0.02 && p95 < 0.3, `típica ${typical} m, p95 ${p95} m`);
});
