import { Layout } from '../../../shared/track/Layout.js';
import { findCar } from '../../../shared/config/cars.js';
import { ATTEMPTS, ROUNDS, SCENES, WALLS, WEATHER } from '../../../shared/config/game.js';
import { newStats } from '../awards.js';
import { BuildPhase } from './BuildPhase.js';

// Menu: cada um escolhe o carro e o anfitrião escolhe as rodadas e as tentativas por trecho, e começa.
export class LobbyPhase {
  name = 'lobby';

  constructor(room) { this.room = room; }

  receive(player, { t, car, rounds, attempts, count, level, walls, scene, weather }) {
    const { room } = this;
    if (t === 'car') player.car = findCar(car).id;
    if (player !== room.host) { room.changed(); return; }
    if (t === 'rounds' && Number.isInteger(rounds)) room.rounds = Math.min(ROUNDS.max, Math.max(1, rounds));
    if (t === 'attempts' && ATTEMPTS.choices.includes(attempts)) room.attempts = attempts;
    if (t === 'bots') room.setBots({ count, level });
    if (t === 'walls' && Object.hasOwn(WALLS.choices, walls)) room.walls = walls;
    if (t === 'scene' && Object.hasOwn(SCENES.choices, scene)) room.scene = scene;
    if (t === 'weather' && Object.hasOwn(WEATHER.choices, weather)) room.weather = weather;
    if (t === 'start') {
      room.layout = new Layout([], { walls: room.walls });
      room.round = 1;
      for (const p of room.players) { p.score = 0; p.stats = newStats(); }
      room.bestCrash = null;
      room.setPhase(new BuildPhase(room));
      return;
    }
    room.changed();
  }
}
