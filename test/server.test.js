// Partida inteira pelo servidor de verdade, com robôs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { loadPhysics } from '../shared/physics/colliders.js';
import { Room } from '../server/game/Room.js';
import { attachSockets } from '../server/net/sockets.js';
import { startLoop } from '../server/loop.js';
import { Bot } from '../tools/bots.mjs';

await loadPhysics();
const until = async (check, ms, what) => {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`demorou demais: ${what}`);
    await new Promise((resolve) => { setTimeout(resolve, 20); });
  }
};

test('limite da sala, partida de 2 rodadas, pontos e volta ao menu', { timeout: 90000 }, async (t) => {
  const room = new Room({ maxPlayers: 3, buildSeconds: 20, resultSeconds: 1 });
  const server = createServer();
  const wss = attachSockets(server, room);
  await new Promise((resolve) => { server.listen(0, resolve); });
  const url = `ws://localhost:${server.address().port}/ws`;
  const stop = startLoop(() => room.tick(), 60 * 4); // 4x mais rápido
  const bots = [];
  t.after(() => { stop(); bots.forEach((b) => b.close()); wss.close(); server.close(); });

  for (const name of ['a', 'b', 'c']) { bots.push(new Bot(url, name)); await until(() => bots.at(-1).state, 2000, 'entrar'); }
  const extra = new Bot(url, 'd');
  bots.push(extra);
  await until(() => extra.full, 2000, 'sala cheia');
  assert.equal(room.online.length, 3);

  bots[1].send({ t: 'start' }); // só o anfitrião começa
  bots[0].send({ t: 'rounds', rounds: 2 });
  await until(() => bots[2].state.rounds === 2, 1000, 'rodadas');
  bots[1].send({ t: 'attempts', attempts: 1 }); // só o anfitrião escolhe
  bots[0].send({ t: 'attempts', attempts: 7 }); // fora das opções
  bots[0].send({ t: 'attempts', attempts: 10 });
  await until(() => bots[2].state.attempts !== 5, 1000, 'tentativas');
  assert.equal(bots[2].state.attempts, 10);
  assert.equal(room.phase.name, 'lobby');

  bots[0].send({ t: 'start' });
  await until(() => room.phase.name === 'race', 5000, 'corrida 1');
  assert.equal(room.layout.count, 3);
  await until(() => room.phase.name === 'results', 35000, 'ranking 1');
  assert.ok(room.players.every((p) => p.score % 50 === 0));
  await until(() => room.phase.name === 'race', 6000, 'corrida 2');
  assert.equal(room.layout.count, 6);

  bots[2].close(); // cai no meio: a corrida continua
  await until(() => room.phase.name === 'results', 45000, 'ranking 2');
  assert.equal(room.phase.final, true);
  assert.equal(room.players.length, 3); // quem caiu ainda aparece no pódio
  bots[0].send({ t: 'next' });
  await until(() => room.phase.name === 'lobby', 1000, 'menu');
  assert.equal(room.players.length, 2);
});
