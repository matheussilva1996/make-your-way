import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPhysics } from '../shared/physics/colliders.js';
import { Layout } from '../shared/track/Layout.js';
import { NEVER_SKIP, RULES, TICK_RATE } from '../shared/config/game.js';
import { PIECES } from '../shared/track/pieces/index.js';
import { dealHand } from '../server/game/hands.js';
import { Race } from '../server/game/Race.js';
import { autopilot } from '../server/game/driver.js';

await loadPhysics();
const track = (...pieces) => new Layout(pieces.map((piece) => ({ piece, flip: false })));
const STILL = { steer: 0, gas: 0, brake: 0, use: 0 };
const auto = (race, racer) => autopilot(race.sim, racer.car);

function play(race, inputs, seconds, until = () => race.over) {
  const log = [];
  for (let i = 0; i < seconds * TICK_RATE && !until(); i++) {
    for (const racer of race.racers) racer.car.input = (inputs[racer.id] ?? (() => STILL))(race, racer);
    race.step();
    log.push(...race.events);
  }
  return log;
}
const lowDrop = (racer) => racer.car.body.setTranslation({ x: racer.car.position.x + 40, y: racer.car.position.y, z: racer.car.position.z }, true);

test('50 por trecho e 50 de bônus só para o primeiro', () => {
  const race = new Race(track('reta', 'curva', 'reta'), ['a', 'b']);
  play(race, { a: auto, b: (r, racer) => (r.tick > 330 ? auto(r, racer) : STILL) }, 40);
  assert.ok(race.over);
  const [a, b] = race.racers;
  assert.deepEqual([a.place, a.points], [1, 200]);
  assert.deepEqual([b.place, b.points], [2, 150]);
});

test('ninguém anda antes da largada', () => {
  const race = new Race(track('reta'), ['a']);
  const z = race.racers[0].car.position.z;
  play(race, { a: auto }, RULES.countdown - 0.1);
  assert.ok(Math.abs(race.racers[0].car.position.z - z) < 0.1);
});

test('quem cai volta quando outro alcança o checkpoint seguinte, sem ganhar o trecho', () => {
  const race = new Race(track('reta', 'reta', 'reta'), ['a', 'b']);
  play(race, {}, 5, () => !race.sim.frozen);
  lowDrop(race.racers[1]);
  play(race, { a: auto }, 20, () => race.lead === 1);
  const [, b] = race.racers;
  assert.equal(b.status, 'racing');
  assert.equal(b.car.checkpoint, 1);
  assert.equal(b.points, 0);
});

test('todos caíram: todos voltam no último checkpoint', () => {
  const race = new Race(track('reta', 'reta'), ['a', 'b']);
  play(race, { a: auto, b: auto }, 20, () => race.racers.every((r) => r.car.checkpoint === 1));
  race.racers.forEach(lowDrop);
  play(race, {}, 6, () => race.racers.every((r) => r.status === 'out'));
  assert.ok(race.racers.every((r) => r.status === 'out'));
  const log = play(race, {}, 3, () => race.racers.every((r) => r.status === 'racing'));
  assert.equal(log.filter((e) => e.type === 'back').length, 2);
  assert.ok(race.racers.every((r) => r.car.checkpoint === 1 && r.points === 50));
});

test('trecho impossível é pulado e parado é eliminado', () => {
  const race = new Race(track('reta', 'reta'), ['a']);
  const log = play(race, {}, 130);
  assert.ok(log.some((e) => e.reason === 'parado'));
  assert.ok(log.some((e) => e.type === 'skip'));
  assert.ok(race.over);
  assert.equal(race.racers[0].points, 0);
});

// Todos caem de novo assim que voltam; devolve quantas vezes todos caíram.
function keepFalling(race, seconds) {
  const fall = (r, racer) => { if (!r.sim.frozen && racer.status === 'racing') lowDrop(racer); return { ...STILL, gas: 1 }; };
  const log = play(race, { a: fall }, seconds, () => race.over || race.lead > 0);
  return { log, falls: log.filter((e) => e.type === 'out').length };
}

test('o trecho é pulado depois do número de tentativas escolhido', () => {
  for (const attempts of [1, 3]) {
    const race = new Race(track('reta', 'reta'), ['a'], attempts);
    const { log, falls } = keepFalling(race, 60);
    assert.equal(falls, attempts);
    assert.ok(log.some((e) => e.type === 'skip'));
  }
});

test('sem limite: nunca pula nem acaba por tempo, até alguém passar', () => {
  const race = new Race(track('reta', 'reta'), ['a'], NEVER_SKIP);
  const { falls } = keepFalling(race, 400);
  assert.ok(falls > 20, `${falls} quedas`);
  assert.ok(!race.over && race.lead === 0);
  play(race, { a: auto }, 40);
  assert.ok(race.over);
  assert.equal(race.racers[0].points, 150);
});

test('sem limite: se todos estão ausentes, a rodada acaba', () => {
  const race = new Race(track('reta', 'reta'), ['a'], NEVER_SKIP);
  play(race, {}, 60);
  assert.ok(!race.over);
  play(race, {}, 90);
  assert.ok(race.over);
});

test('jogador ausente só faz esperar uma vez', () => {
  const race = new Race(track('reta', 'reta'), ['a']);
  const outs = [];
  for (let i = 0; i < 60 * 30; i++) { race.step(); if (race.events.some((e) => e.type === 'out')) outs.push(race.tick / TICK_RATE); }
  assert.ok(outs[1] - outs[0] < 5, outs.join());
});

test('quem sai não segura a corrida', () => {
  const race = new Race(track('reta'), ['a', 'b']);
  race.leave('b');
  play(race, { a: auto }, 20);
  assert.ok(race.over);
  assert.equal(race.racers[0].place, 1);
});

test('sempre cabe um trecho, mesmo com 6 jogadores e 10 rodadas', () => {
  for (let n = 0; n < 4; n++) {
    const layout = new Layout();
    for (let i = 0; i < 60; i++) {
      const { pieces, objects } = dealHand(layout);
      assert.ok(objects.length === 4 && pieces.length >= 2);
      const options = pieces.flatMap((id) => [[id, false], [id, true]]).filter(([id, flip]) => layout.fits(id, flip));
      assert.ok(options.length > 0, `trecho ${i}: nada cabe`);
      const [piece, flip] = options[Math.floor(Math.random() * options.length)];
      layout.add({ piece, flip });
    }
  }
});

test('trechos chegando embalado: o piloto automático quase nunca cai', () => {
  let falls = 0;
  for (let n = 0; n < 6; n++) {
    const layout = new Layout();
    for (let i = 0; i < 12; i++) {
      const options = PIECES.flatMap(({ id }) => [[id, false], [id, true]]).filter(([id, flip]) => layout.fits(id, flip));
      const [piece, flip] = options[(n * 31 + i * 17) % options.length];
      layout.add({ piece, flip });
    }
    const race = new Race(layout, ['a']);
    const log = play(race, { a: auto }, 200);
    falls += log.filter((e) => e.type === 'out').length;
    assert.equal(race.racers[0].place, 1);
  }
  assert.ok(falls <= 4, `${falls} quedas em 72 trechos`);
});
