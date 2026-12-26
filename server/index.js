import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { startLoop } from './loop.js';
import { staticFiles } from './net/staticFiles.js';
import { attachSockets } from './net/sockets.js';
import { Room } from './game/Room.js';
import { loadPhysics } from '../shared/physics/colliders.js';
import { TICK_RATE } from '../shared/config/game.js';

await loadPhysics();
const room = new Room(config);
const files = staticFiles(fileURLToPath(new URL('../dist', import.meta.url)));

const server = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, players: room.humans.length, bots: room.bots.length, max: config.maxPlayers, phase: room.phase.name }));
    return;
  }
  files(req, res);
});
const sockets = attachSockets(server, room);
const stop = startLoop(() => {
  try {
    room.tick();
  } catch (error) { // um erro numa partida não pode derrubar o servidor
    console.error('Erro na partida, voltando ao menu:', error);
    room.reset();
  }
}, TICK_RATE);
server.listen(config.port, () => console.log(`Make Your Way na porta ${server.address().port} (até ${config.maxPlayers} jogadores)`));

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    stop();
    for (const socket of sockets.clients) socket.close(1001);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}
