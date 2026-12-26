import { WebSocketServer } from 'ws';

const PING_EVERY = 10000; // ms; quem não responde a dois seguidos caiu

// Liga os WebSockets à sala: cada conexão entra com { t: 'join' } e depois manda mensagens para ela.
export function attachSockets(server, room) {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

  wss.on('connection', (socket) => {
    let player = null;
    socket.alive = true;
    socket.on('pong', () => { socket.alive = true; });
    socket.on('error', () => {}); // o 'close' vem em seguida
    const send = (message) => {
      if (socket.readyState === socket.OPEN) socket.send(typeof message === 'string' ? message : JSON.stringify(message));
    };

    socket.on('message', (data) => {
      let message;
      try { message = JSON.parse(data); } catch { return; }
      if (!message || typeof message !== 'object') return;
      if (message.t === 'ping') { send({ t: 'pong', at: message.at }); return; }
      if (message.t === 'join') {
        if (player) return;
        player = room.join(message, { send, close: () => socket.close() }); // recusado: a sala já respondeu
        return;
      }
      if (!player) return;
      if (message.t === 'leave') { room.quit(player, send); player = null; return; }
      room.receive(player, message, send);
    });
    socket.on('close', () => {
      room.forget(send);
      if (player) room.leave(player, send);
    });
  });

  const timer = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.alive) { socket.terminate(); continue; }
      socket.alive = false;
      socket.ping();
    }
  }, PING_EVERY);
  wss.on('close', () => clearInterval(timer));
  return wss;
}
