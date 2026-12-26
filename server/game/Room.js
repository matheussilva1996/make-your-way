import { randomUUID } from 'node:crypto';
import { Layout } from '../../shared/track/Layout.js';
import { PLAYER_COLORS } from '../../shared/config/game.js';
import { findCar } from '../../shared/config/cars.js';
import { LobbyPhase } from './phases/LobbyPhase.js';

const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Piloto';

// A única sala do jogo: quem está nela, a pista montada até agora e a fase da partida.
export class Room {
  players = []; // na ordem em que entraram; quem caiu no meio da partida fica com online = false
  layout = new Layout();
  round = 0;
  phase;
  #dirty = false;
  #nextId = 1;

  constructor(config) {
    this.config = config;
    this.rounds = Math.min(config.defaultRounds, config.maxRounds);
    this.phase = new LobbyPhase(this);
  }

  get online() { return this.players.filter((p) => p.online); }
  get host() { return this.online[0] ?? null; } // o mais antigo comanda a partida

  // Entra na sala (ou volta para ela, com a mesma chave). null se estiver cheia.
  join({ name, car, key }, { send, close }) {
    let player = typeof key === 'string' ? this.players.find((p) => p.key === key) : null;
    if (player?.online) player.close(); // a mesma pessoa abriu de novo: fica a conexão nova
    else if (this.online.length >= this.config.maxPlayers) return null;
    if (!player) {
      const used = new Set(this.players.map((p) => p.color));
      player = {
        id: this.#nextId++, key: randomUUID(), score: 0,
        color: PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[this.#nextId % PLAYER_COLORS.length],
      };
      this.players.push(player);
    }
    Object.assign(player, { name: cleanName(name), car: findCar(car).id, online: true, send, close });
    player.send({ t: 'welcome', id: player.id, key: player.key });
    this.phase.joined?.(player);
    this.changed();
    return player;
  }

  leave(player, send) {
    if (player.send !== send) return; // conexão antiga de quem já voltou
    player.online = false;
    if (this.phase.name === 'lobby') this.#forgetOffline();
    if (this.online.length === 0) { this.reset(); return; }
    this.phase.left?.(player);
    this.changed();
  }

  receive(player, message, send) {
    if (player.send !== send) return;
    this.phase.receive?.(player, message);
  }

  tick() {
    this.phase.tick?.();
    if (this.#dirty) this.#publish();
  }

  setPhase(phase) {
    this.phase.dispose?.();
    this.phase = phase;
    phase.enter?.();
    this.changed();
  }

  // De volta ao menu, com a pista zerada.
  reset() {
    this.layout = new Layout();
    this.round = 0;
    this.#forgetOffline();
    for (const player of this.players) player.score = 0;
    this.setPhase(new LobbyPhase(this));
  }

  // O estado mudou: todo mundo recebe a sala inteira no próximo passo.
  changed() { this.#dirty = true; }

  broadcast(message) {
    const text = JSON.stringify(message);
    for (const player of this.online) player.send(text);
  }

  #forgetOffline() { this.players = this.players.filter((p) => p.online); }

  #publish() {
    this.#dirty = false;
    const common = {
      t: 'state', phase: this.phase.name, round: this.round, rounds: this.rounds,
      maxRounds: this.config.maxRounds, maxPlayers: this.config.maxPlayers, host: this.host?.id,
      players: this.players.map(({ id, name, car, color, score, online }) => ({ id, name, car, color, score, online })),
      layout: this.layout.toJSON(),
    };
    for (const player of this.online) player.send({ ...common, ...this.phase.view?.(player) });
  }
}
