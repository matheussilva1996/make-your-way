import { randomUUID } from 'node:crypto';
import { Layout } from '../../shared/track/Layout.js';
import { ATTEMPTS, BOTS, PLAYER_COLORS, ROUNDS, SCENES, WALLS, WEATHER } from '../../shared/config/game.js';
import { findCar } from '../../shared/config/cars.js';
import { newStats } from './awards.js';
import { createBot } from './bots.js';
import { LobbyPhase } from './phases/LobbyPhase.js';

const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Piloto';

// A única sala do jogo: quem está nela, a pista montada até agora e a fase da partida.
export class Room {
  players = []; // na ordem em que entraram; quem caiu no meio da partida fica com online = false
  layout = new Layout();
  round = 0;
  rounds = ROUNDS.initial;
  attempts = ATTEMPTS.initial;
  botCount = 0; // quantos bots o anfitrião pediu
  botLevel = BOTS.initial;
  walls = WALLS.initial;
  scene = SCENES.initial;
  weather = WEATHER.initial;
  bestCrash = null; // gravação da melhor batida da partida (CrashRecorder.js)
  phase;
  #dirty = false;
  #nextId = 1;
  #waiting = new Set(); // quem saiu no meio da partida e espera ela acabar

  constructor(config) {
    this.config = config;
    this.phase = new LobbyPhase(this);
  }

  get online() { return this.players.filter((p) => p.online); }
  get humans() { return this.online.filter((p) => !p.bot); }
  get bots() { return this.online.filter((p) => p.bot); }
  get host() { return this.humans[0] ?? null; } // o mais antigo comanda a partida

  // Entra na sala (ou volta para ela, com a mesma chave). null se estiver cheia ou se a pessoa saiu desta partida.
  join({ name, car, key }, { send, close }) {
    let player = typeof key === 'string' ? this.players.find((p) => p.key === key) : null;
    if (player?.quit) { // saiu por vontade própria: só volta quando a sala reiniciar
      this.#waiting.add(send);
      send({ t: 'left', waiting: true });
      return null;
    }
    if (player?.online) player.close(); // a mesma pessoa abriu de novo: fica a conexão nova
    else if (this.humans.length >= this.config.maxPlayers) { send({ t: 'full', max: this.config.maxPlayers }); return null; }
    else if (this.online.length >= this.config.maxPlayers) this.#removeBot(); // gente tem preferência sobre bot
    player ??= this.#addPlayer({ key: randomUUID() });
    Object.assign(player, { name: cleanName(name), car: findCar(car).id, online: true, send, close });
    player.send({ t: 'welcome', id: player.id, key: player.key });
    this.phase.joined?.(player);
    this.#syncBots();
    this.changed();
    return player;
  }

  // Botão "Sair". No meio da partida a pessoa fica esperando a sala reiniciar.
  quit(player, send) {
    if (player.send !== send) return;
    player.quit = true;
    this.leave(player, send);
    const waiting = this.phase.name !== 'lobby';
    if (waiting) this.#waiting.add(send);
    send({ t: 'left', waiting });
  }

  // A conexão fechou: não precisa mais avisar quando a sala liberar.
  forget(send) { this.#waiting.delete(send); }

  leave(player, send) {
    if (player.send !== send) return; // conexão antiga de quem já voltou
    player.online = false;
    if (this.phase.name === 'lobby') this.#forgetOffline();
    if (this.humans.length === 0) { this.reset(); return; } // sala só com bots não continua
    this.phase.left?.(player);
    this.#syncBots();
    this.changed();
  }

  setBots({ count = this.botCount, level = this.botLevel }) {
    if (Number.isInteger(count)) this.botCount = Math.max(0, Math.min(count, this.config.maxPlayers - this.humans.length));
    if (Object.hasOwn(BOTS.levels, level)) this.botLevel = level;
    this.#syncBots();
    this.changed();
  }

  // No menu, os bots sentados na sala acompanham o que o anfitrião pediu e as vagas que sobram.
  #syncBots() {
    if (this.phase.name !== 'lobby') return;
    const wanted = Math.min(this.botCount, this.config.maxPlayers - this.humans.length);
    while (this.bots.length > wanted) this.#removeBot();
    while (this.bots.length < wanted) createBot(this.#addPlayer({ bot: true }), this.players);
  }

  #addPlayer(extra) {
    const used = new Set(this.players.map((p) => p.color));
    const player = {
      id: this.#nextId++, score: 0, stats: newStats(), online: true,
      color: PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[this.#nextId % PLAYER_COLORS.length],
      ...extra,
    };
    this.players.push(player);
    return player;
  }

  // Tira o bot mais novo. No meio da partida ele sai como quem caiu.
  #removeBot() {
    const bot = this.bots.at(-1);
    if (!bot) return;
    bot.online = false;
    if (this.phase.name === 'lobby') this.#forgetOffline();
    else this.phase.left?.(bot);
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
    if (phase.name === 'lobby') { // sala reiniciada: libera quem tinha saído
      for (const send of this.#waiting) send({ t: 'free' });
      this.#waiting.clear();
    }
    this.changed();
  }

  // De volta ao menu, com a pista zerada.
  reset() {
    this.layout = new Layout();
    this.round = 0;
    this.#forgetOffline();
    if (this.humans.length === 0) { // ninguém sobrou: a próxima sessão começa sem bots
      this.players = [];
      this.botCount = 0;
      this.botLevel = BOTS.initial;
      this.walls = WALLS.initial;
      this.scene = SCENES.initial;
      this.weather = WEATHER.initial;
    }
    for (const player of this.players) player.score = 0;
    this.setPhase(new LobbyPhase(this));
    this.#syncBots();
  }

  get wet() { return this.layout.wet; }

  // Começo de cada rodada: chove ou não?
  rollWeather() { this.layout.wet = this.weather === 'surpresa' ? Math.random() < WEATHER.wetChance : this.weather === 'chuva'; }

  // O estado mudou: todo mundo recebe a sala inteira no próximo passo.
  changed() { this.#dirty = true; }

  broadcast(message) {
    const text = JSON.stringify(message);
    for (const player of this.humans) player.send(text);
  }

  #forgetOffline() { this.players = this.players.filter((p) => p.online); }

  #publish() {
    this.#dirty = false;
    const common = {
      t: 'state', phase: this.phase.name, round: this.round, rounds: this.rounds,
      attempts: this.attempts, botLevel: this.botLevel, walls: this.walls, scene: this.scene, weather: this.weather,
      wet: this.phase.name === 'lobby' ? this.weather === 'chuva' : this.wet, maxPlayers: this.config.maxPlayers, host: this.host?.id,
      players: this.players.map(({ id, name, car, color, score, online, bot = false }) => ({ id, name, car, color, score, online, bot })),
      layout: this.layout.toJSON(),
    };
    for (const player of this.humans) player.send({ ...common, ...this.phase.view?.(player) });
  }
}
