// Sair da partida e bots, direto na sala (sem rede).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPhysics } from '../shared/physics/colliders.js';
import { BOTS, TICK_RATE } from '../shared/config/game.js';
import { Room } from '../server/game/Room.js';

import * as builder from '../server/game/phases/BuildPhase.js';

await loadPhysics();
const newRoom = (maxPlayers = 4) => new Room({ maxPlayers, buildSeconds: 30, resultSeconds: 1 });

function connect(room, name, key) {
  const inbox = [];
  const send = (message) => inbox.push(typeof message === 'string' ? JSON.parse(message) : message);
  const player = room.join({ name, key }, { send, close() {} });
  return { player, send, inbox, last: (t) => inbox.findLast((m) => m.t === t), say: (message) => room.receive(player, message, send) };
}
const run = (room, seconds, until) => { for (let i = 0; i < seconds * TICK_RATE && !until(); i++) room.tick(); };

test('quem sai no meio da partida espera todos saírem para a sala reiniciar', () => {
  const room = newRoom();
  const [a, b, c] = ['a', 'b', 'c'].map((name) => connect(room, name));
  const { key } = b.last('welcome');
  a.say({ t: 'start' });

  room.quit(b.player, b.send);
  assert.deepEqual(b.last('left'), { t: 'left', waiting: true });
  const again = connect(room, 'b', key); // recarregou a página e tentou voltar
  assert.equal(again.player, null);
  assert.equal(again.last('left').waiting, true);

  room.quit(a.player, a.send); // o anfitrião sai: o próximo assume e a partida segue
  assert.equal(room.phase.name, 'build');
  assert.equal(room.host, c.player);
  assert.equal(b.last('free'), undefined);

  room.quit(c.player, c.send);
  assert.equal(room.phase.name, 'lobby');
  assert.equal(c.last('left').waiting, false);
  for (const who of [a, b, again]) assert.ok(who.last('free'));
  assert.ok(connect(room, 'b', key).player);
});

test('sair no menu libera a vaga na hora', () => {
  const room = newRoom();
  const a = connect(room, 'a');
  const b = connect(room, 'b');
  room.quit(b.player, b.send);
  assert.equal(b.last('left').waiting, false);
  assert.equal(room.players.length, 1);
  assert.equal(room.host, a.player);
});

test('bots: só o anfitrião escolhe, respeitam o limite e cedem vaga para gente', () => {
  const room = newRoom(3);
  const a = connect(room, 'a');
  a.say({ t: 'bots', count: 99, level: 'dificil' });
  a.say({ t: 'bots', level: 'impossivel' });
  assert.deepEqual([room.bots.length, room.botLevel], [2, 'dificil']);

  const b = connect(room, 'b');
  assert.deepEqual([room.humans.length, room.bots.length], [2, 1]);
  b.say({ t: 'bots', count: 0 });
  assert.equal(room.bots.length, 1);

  room.quit(b.player, b.send); // a vaga volta para o bot
  assert.equal(room.bots.length, 2);
  room.quit(a.player, a.send); // sem gente a sala zera
  assert.deepEqual([room.players.length, room.botCount, room.botLevel], [0, 0, BOTS.initial]);
});

test('quem entra com a partida cheia de bots toma o lugar de um', () => {
  const room = newRoom(2);
  const a = connect(room, 'a');
  a.say({ t: 'bots', count: 1 });
  a.say({ t: 'start' });
  const b = connect(room, 'b');
  assert.ok(b.player);
  assert.deepEqual([room.humans.length, room.bots.length], [2, 0]);
  run(room, 40, () => room.phase.name === 'race');
  assert.equal(room.phase.name, 'race');
});

for (const level of Object.keys(BOTS.levels)) {
  test(`partida sozinho contra bots no nível ${level}`, () => {
    const room = newRoom();
    const a = connect(room, 'a');
    a.say({ t: 'bots', count: 3, level });
    a.say({ t: 'rounds', rounds: 2 });
    a.say({ t: 'start' });
    for (const round of [1, 2]) {
      run(room, 40, () => a.last('state')?.step !== undefined);
      a.say({ t: 'skip' });
      run(room, 300, () => room.phase.name === 'results');
      assert.equal(room.phase.name, 'results', `rodada ${round}`);
      assert.equal(room.layout.count, round * 4);
      a.say({ t: 'next' });
    }
    assert.equal(room.phase.name, 'lobby');
    assert.equal(room.bots.length, 3); // continuam para a próxima partida
    assert.ok(room.players.every((p) => p.score === 0));
  });
}

test('pista que bate: saem os trechos e objetos da rodada, de todos, e a montagem recomeça', () => {
  const room = newRoom();
  const [a, b] = ['a', 'b'].map((name) => connect(room, name));
  a.say({ t: 'start' });
  room.tick();
  const place = (who) => {
    who.last('state').hand.pieces = ['retorno']; // força a mão: dois retornos para o mesmo lado batem
    who.say({ t: 'piece', id: 'retorno', flip: false, slope: 0 });
    room.tick();
  };
  place(a);
  assert.equal(room.layout.count, 1);
  place(b);
  assert.equal(room.layout.count, 0);
  for (const who of [a, b]) {
    assert.equal(who.last('crash').name, 'b');
    assert.equal(who.last('state').step, 'piece');
  }
  assert.equal(room.phase.name, 'build');
});

test('paredes: só o anfitrião escolhe, e a pista segue a escolha', () => {
  const room = newRoom();
  const [a, b] = ['a', 'b'].map((name) => connect(room, name));
  b.say({ t: 'walls', walls: 'nenhuma' });
  assert.equal(room.walls, 'trecho');
  a.say({ t: 'walls', walls: 'nenhuma' });
  a.say({ t: 'start' });
  assert.ok(room.layout.segments[0].frames.every((f) => f.rail === 'none'));
});

test('6 jogadores e 10 rodadas de curvas: a montagem sempre segue', () => {
  const room = newRoom(6);
  const a = connect(room, 'a');
  a.say({ t: 'bots', count: 5 });
  a.say({ t: 'rounds', rounds: 10 });
  a.say({ t: 'start' });
  for (let round = 1; round <= 10; round++) {
    run(room, 120, () => room.phase.name === 'race');
    assert.equal(room.phase.name, 'race', `rodada ${round}, ${room.layout.count} trechos`);
    room.phase.dispose();
    room.phase = { name: 'none', dispose() {} }; // pula a corrida: aqui só interessa a montagem
    room.round += 1;
    const { BuildPhase } = builder;
    room.setPhase(new BuildPhase(room));
  }
});
