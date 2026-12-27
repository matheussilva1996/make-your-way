import { DT } from '#shared/config/physics.js';
import { TICK_RATE } from '#shared/config/game.js';
import { NO_INPUT } from '#shared/physics/Car.js';
import { packInput } from '#shared/protocol.js';
import { CarView } from '../entities/CarView.js';
import { Effects } from '../entities/Effects.js';
import { ItemBoxes } from '../world/ItemBoxes.js';
import { buzz } from '../device/haptics.js';
import { HazardsView } from './HazardsView.js';
import { CameraRig } from './CameraRig.js';
import { Prediction } from './Prediction.js';

const SEND_EVERY = 2; // passos por mensagem de comandos

// Uma corrida no navegador: comandos, previsão, carros na tela, câmera, som e painel.
export class RaceSession {
  #views = new Map();
  #clock = 0; // segundos ainda não simulados
  #outbox = [];
  #boxes = '';
  #deadlines = [];
  #watching;

  constructor({ stage, track, input, audio, hud, send }, state, layout, me) {
    Object.assign(this, { stage, track, input, audio, hud, send, state, layout, me });
    this.players = new Map(state.players.map((player) => [player.id, player]));
    this.prediction = new Prediction(layout, state.grid, me, state.goTick);
    for (const id of state.grid) this.#views.set(id, new CarView(stage.scene, this.players.get(id), id === me, stage.theme.dark));
    this.effects = new Effects(stage.scene);
    this.itemBoxes = new ItemBoxes(stage.scene, layout);
    this.hazards = new HazardsView(stage.scene);
    this.camera = new CameraRig(stage.camera);
    this.#watching = me;
    input.start();
    hud.start({ total: layout.count, round: state.round, rounds: state.rounds, players: this.players, me, mode: input.mode });
  }

  onSnapshot(snapshot) {
    this.prediction.reconcile(snapshot);
    this.#boxes = snapshot.b;
    this.#deadlines = snapshot.d;
    for (const event of snapshot.e ?? []) this.#onEvent(event);
  }

  #onEvent(event) {
    const { hud, audio, effects, me } = this;
    const mine = event.car === me;
    const car = this.prediction.sim.cars.get(event.car);
    const name = this.players.get(event.car)?.name;
    if (event.type === 'out') {
      effects.explode(car.position);
      audio.explosion(mine ? 1 : 0.35);
      if (mine) { this.camera.shake(1.2); buzz('out'); }
      const guilty = event.by === me ? ' (culpa sua 😈)' : event.by ? ` (culpa de ${this.players.get(event.by)?.name ?? 'alguém'})` : '';
      hud.feed(`${mine ? 'Você' : name} saiu: ${event.reason}${guilty}`, mine || event.by === me);
    }
    if (event.type === 'checkpoint' && mine) { if (event.points) hud.points(event.points); audio.checkpoint(); buzz('checkpoint'); }
    if (event.type === 'finish') {
      hud.feed(mine ? `Você chegou em ${event.place}º!` : `${name} chegou em ${event.place}º`, mine);
      if (mine) { audio.finish(); buzz('finish'); if (event.place === 1) hud.points(50, 'chegou em 1º'); }
    }
    if (event.type === 'power') {
      if (event.power === 'onda') effects.shockwave(car.position);
      audio.power(event.power, mine ? 1 : 0.4);
      if (mine) buzz('power');
      if (event.power === 'troca') this.#onSwap(event, name);
    }
    if (event.type === 'hit') {
      if (event.blocked) audio.beep(300, 0.2);
      else { effects.explode(car.position); audio.explosion(mine ? 0.9 : 0.35); }
      if (mine) { buzz('hit'); if (!event.blocked) this.camera.shake(1); }
      const by = event.by === me ? 'Seu míssil' : `O míssil de ${this.players.get(event.by)?.name ?? 'alguém'}`;
      if (mine || event.by === me) hud.feed(`${by} ${event.blocked ? 'bateu no escudo' : `acertou ${mine ? 'você' : name}`}`, true);
    }
    if (event.type === 'back' && mine) { this.camera.cut(); audio.beep(660, 0.15); }
    if (event.type === 'reset' && mine) { this.camera.cut(); audio.beep(660, 0.15); hud.feed('Carro desvirado', true); }
    if (event.type === 'pulled' && mine) { this.camera.cut(); audio.beep(440, 0.3); hud.feed('Tempo esgotado: você foi levado ao checkpoint', true); }
    if (event.type === 'skip') hud.feed('Trecho pulado: ninguém conseguiu passar', true);
    if (event.type === 'bounce') { audio.bounce(mine ? 1 : 0.3); if (mine) this.camera.shake(0.7); }
    if (event.type === 'jump') audio.bounce(mine ? 0.7 : 0.2);
    if (event.type === 'box' && mine) { audio.beep(980, 0.12); buzz('box'); }
  }

  #onSwap({ car, with: other, blocked }, name) {
    const { hud, me } = this;
    const leader = this.players.get(other)?.name;
    if (blocked) { if (car === me || other === me) hud.feed(`${other === me ? 'Seu escudo' : `O escudo de ${leader}`} impediu a troca`, true); return; }
    if (car === me || other === me) this.camera.cut();
    if (other === me) { buzz('hit'); hud.feed(`${name} trocou de lugar com você!`, true); } else hud.feed(`${car === me ? 'Você' : name} trocou de lugar com ${leader}`, car === me);
  }

  frame(dt) {
    const { prediction } = this;
    this.#clock += dt;
    while (this.#clock >= DT) {
      this.#clock -= DT;
      this.#step();
    }
    prediction.settle(dt);
    const alpha = this.#clock / DT;
    for (const [id, view] of this.#views) {
      const car = prediction.sim.cars.get(id);
      view.update(prediction.pose(id, alpha), { visible: car.active, turbo: car.turbo > 0, ghost: car.ghost > 0 && !car.braking, shield: car.shield, onGround: car.grounded > 0 }, this.stage.camera.position);
    }
    this.track.update(prediction.sim.tick + alpha);
    this.itemBoxes.update(this.#boxes);
    this.hazards.update(prediction.sim);
    this.effects.update(dt);
    return this.#follow(dt, alpha);
  }

  #step() {
    const racing = this.prediction.statuses.get(this.me) === 'racing';
    const input = this.prediction.myCar ? this.input.read() : NO_INPUT;
    const before = this.prediction.myCar?.velocity;
    const seq = this.prediction.step(input);
    if (!this.prediction.myCar) return;
    if (racing && !input.use) this.#feelImpact(before, this.prediction.myCar.velocity);
    this.#outbox.push(packInput(input));
    if (this.#outbox.length < SEND_EVERY) return;
    this.send({ t: 'in', s: seq - this.#outbox.length + 1, d: this.#outbox });
    this.#outbox = [];
  }

  // Mudança brusca de velocidade = batida.
  #feelImpact(a, b) {
    const hit = Math.hypot(b.x - a.x, b.z - a.z);
    if (hit < 4) return;
    this.audio.crash(Math.min(1, hit / 16));
    buzz('crash', Math.min(1, hit / 20));
    this.camera.shake(Math.min(0.8, hit / 20));
  }

  // Quem a câmera segue: o próprio carro ou, fora da pista, o corredor mais adiantado.
  #target() {
    const { statuses, sim } = this.prediction;
    const mine = statuses.get(this.me);
    if (mine === 'racing' || mine === 'finished') return this.me;
    const racing = [...sim.cars.values()].filter((car) => statuses.get(car.id) === 'racing').sort((a, b) => b.checkpoint - a.checkpoint);
    if (racing.some((car) => car.id === this.#watching)) return this.#watching;
    return racing[0]?.id ?? this.#watching ?? sim.cars.keys().next().value;
  }

  #follow(dt, alpha) {
    const { prediction, hud, audio } = this;
    const { sim, statuses } = prediction;
    const id = this.#target();
    if (id !== this.#watching) { this.#watching = id; this.camera.cut(); }
    const car = sim.cars.get(id);
    const pose = prediction.pose(id, alpha);
    const spot = sim.locate(car);
    const speed = Math.hypot(car.velocity.x, car.velocity.y, car.velocity.z);
    if (car.active || sim.frozen) this.camera.update(dt, pose, car.velocity, spot.frame, Math.abs(spot.y) < 4);
    const mine = prediction.myCar;
    audio.engine(car.active ? speed : 0, car.input.gas, car.active);
    hud.update({
      speed: speed * 3.6, segment: Math.min(this.layout.count, car.checkpoint + 1), item: mine?.item ?? null,
      status: statuses.get(this.me) ?? 'spectator', watching: id === this.me ? null : this.players.get(id)?.name,
      countdown: (sim.goTick - sim.tick) / TICK_RATE,
      timeLeft: mine?.active && !mine.braking ? this.#timeLeft(mine.checkpoint) : 0,
      order: this.#standings(),
    });
    return pose.position;
  }

  // Segundos para passar o próximo checkpoint que o líder já passou (0 = sem prazo).
  #timeLeft(checkpoint) {
    const next = this.#deadlines.find(([k]) => k > checkpoint);
    return next ? Math.max(0, Math.ceil((next[1] - this.prediction.sim.tick) / TICK_RATE)) : 0;
  }

  #standings() {
    const { sim, statuses } = this.prediction;
    return [...sim.cars.values()].map((car) => ({ id: car.id, status: statuses.get(car.id), checkpoint: car.checkpoint }))
      .sort((a, b) => b.checkpoint - a.checkpoint);
  }

  nextCamera() { this.hud.feed(`Câmera: ${this.camera.next()}`); }
  resetCar() { this.send({ t: 'reset' }); }

  dispose() {
    for (const view of this.#views.values()) view.dispose();
    this.itemBoxes.dispose();
    this.hazards.dispose();
    this.effects.dispose();
    this.prediction.dispose();
    this.audio.engine(0, 0, false);
    this.hud.stop();
  }
}
