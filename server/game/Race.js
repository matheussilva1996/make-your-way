import { ATTEMPTS, NEVER_SKIP, POINTS, RULES, TICK_RATE } from '../../shared/config/game.js';
import { itemBoxes } from '../../shared/objects/itemBoxes.js';
import { POWER_IDS, POWERS } from '../../shared/physics/powers.js';
import { newStats } from './awards.js';
import { Simulation } from '../../shared/physics/Simulation.js';
import { basisQuat, clamp, dot, length, sub } from '../../shared/math/vec.js';
import { nearest, onFrame } from '../../shared/track/frames.js';
import { CrashRecorder } from './CrashRecorder.js';
import { pick } from './hands.js';

const ticks = (seconds) => Math.round(seconds * TICK_RATE);
const GATE = { x: 8.5, y: 7, depth: 12 }; // tamanho do portal do checkpoint
const GHOST = 1.6; // segundos sem bater em ninguém depois de voltar
const BLAME = 3; // segundos em que uma queda ainda é culpa de quem mexeu com o carro
const BOX_BACK = 6; // segundos até a caixa "?" reaparecer

// Uma rodada: junta a física com as regras (checkpoints, quedas, voltas, pontos e fim). Não sabe nada de rede.
export class Race {
  racers = [];
  events = []; // acontecimentos deste passo, para avisar os jogadores
  over = false;
  lead = 0; // último checkpoint alcançado por alguém: é onde os caídos voltam
  #wipes = 0;
  #respawnIn = 0;
  #endsAt;
  #quiet = 0; // passos seguidos com todos ausentes
  #boxes;
  #late = []; // avisos de pedidos que chegaram entre dois passos
  #deadlines = new Map(); // checkpoint -> passo em que acaba o tempo de quem ainda não passou

  constructor(layout, ids, attempts = ATTEMPTS.initial, bots = []) {
    this.attempts = attempts;
    this.layout = layout;
    this.sim = new Simulation(layout);
    this.sim.goTick = ticks(RULES.countdown);
    this.sim.watchHits = true;
    this.recorder = new CrashRecorder(this.sim);
    this.#boxes = itemBoxes(layout).map((position) => ({ position, backAt: 0 }));
    this.#endsAt = this.sim.goTick + this.#patience;
    ids.forEach((id, slot) => {
      const car = this.sim.addCar(id);
      car.place(layout.spawn(0, slot), 0);
      this.racers.push({ id, slot, car, status: 'racing', segments: 0, points: 0, place: 0, idle: 0, flipped: 0, resetAt: 0, away: false, scored: new Set(), stats: newStats(), bot: bots.includes(id) });
    });
  }

  get finish() { return this.layout.count; }
  // Passos sem ninguém avançar até a rodada acabar.
  get #patience() { return this.attempts === NEVER_SKIP ? Infinity : ticks(30 + RULES.secondsPerAttempt * this.attempts); }
  get tick() { return this.sim.tick; }
  get boxes() { return this.#boxes.map((box) => (box.backAt > this.tick ? 0 : 1)); }

  // Prazos ainda correndo: [checkpoint, passo em que acaba].
  get deadlines() { return [...this.#deadlines].filter(([, at]) => at > this.tick); }

  find(id) { return this.racers.find((racer) => racer.id === id); }

  leave(id) {
    const racer = this.find(id);
    if (racer && racer.status !== 'finished') this.#remove(racer, 'gone');
  }

  // Voltou à sala no meio da corrida: espera o próximo checkpoint como quem caiu.
  comeBack(id) {
    const racer = this.find(id);
    if (racer?.status === 'gone') racer.status = 'out';
  }

  // Pedido do jogador (botão ou R): põe o carro de pé.
  reset(id) {
    const racer = this.find(id);
    if (this.sim.frozen || racer?.status !== 'racing' || this.tick < racer.resetAt) return;
    if (length(racer.car.velocity) >= RULES.resetSpeed) return;
    this.#upright(racer);
    this.#late.push({ type: 'reset', car: id });
  }

  step() {
    this.events = this.#late.splice(0);
    this.recorder.before();
    this.sim.step();
    this.recorder.after();
    for (const event of this.sim.events) {
      this.events.push(event);
      if (event.type === 'power') this.find(event.car).stats.powers += 1;
      if (event.type === 'burn') this.#eliminate(this.find(event.car), 'fogo');
    }
    if (this.sim.frozen) return;
    for (const racer of this.racers) if (racer.status === 'racing') this.#judge(racer);
    this.#catchUp();
    this.#regroup();
    this.#checkEnd();
  }

  #judge(racer) {
    const { car } = racer;
    const reached = this.#gateCrossed(car);
    if (reached) this.#reach(racer, reached);
    if (racer.status !== 'racing') return;
    this.#takeBox(car);
    if (this.#fell(car)) { this.#eliminate(racer, 'queda'); return; }
    racer.idle = length(car.velocity) < 1.5 ? racer.idle + 1 : 0;
    const tipped = dot(car.up, this.sim.locate(car).frame.up) < 0.35; // em relação à pista, não ao céu
    racer.flipped = tipped && length(car.velocity) < RULES.resetSpeed ? racer.flipped + 1 : 0;
    if (car.input.gas || car.input.brake) racer.away = false;
    if (racer.idle > ticks(racer.away ? RULES.idleAway : RULES.idle)) {
      racer.away = true;
      this.#eliminate(racer, 'parado');
    }
    if (racer.status === 'racing' && racer.flipped > ticks(RULES.flipped)) {
      this.#upright(racer);
      this.events.push({ type: 'reset', car: racer.id });
    }
  }

  #gateCrossed({ checkpoint, position }) {
    for (let k = checkpoint + 1; k <= this.finish; k++) {
      const gate = this.sim.segments[k].frames.at(-1);
      const d = sub(position, gate.p);
      const ahead = dot(d, gate.forward);
      if (ahead > 0 && ahead < GATE.depth && Math.abs(dot(d, gate.right)) < GATE.x && Math.abs(d.y) < GATE.y) return k;
    }
    return 0;
  }

  #fell({ checkpoint, position }) {
    const near = this.sim.segments.slice(checkpoint, checkpoint + 3).map((segment) => segment.lowest);
    return position.y < Math.min(...near) - RULES.fallMargin;
  }

  #reach(racer, k) {
    racer.car.checkpoint = k;
    const fresh = !racer.scored.has(k); // quem foi levado para trás por uma troca não ganha o trecho de novo
    if (fresh) {
      racer.scored.add(k);
      racer.segments += 1;
      racer.points += POINTS.segment;
    }
    this.events.push({ type: 'checkpoint', car: racer.id, k, points: fresh ? POINTS.segment : 0 });
    if (k === this.finish) { this.#arrive(racer); return; }
    if (k <= this.lead) return;
    this.#advanceLead(k);
    this.#deadlines.set(k, this.tick + ticks(RULES.catchUp));
    for (const other of this.racers) if (other.status === 'out') this.#revive(other);
  }

  // Acabou o tempo de um checkpoint: quem não passou é levado até ele, sem os pontos do trecho.
  #catchUp() {
    for (const racer of this.racers) {
      if (racer.status !== 'racing') continue;
      let target = 0;
      for (const [k, at] of this.#deadlines) if (at <= this.tick && k > racer.car.checkpoint) target = Math.max(target, k);
      if (!target) continue;
      racer.car.place(this.layout.spawn(target, racer.slot), target, ticks(GHOST));
      racer.idle = racer.flipped = 0;
      this.events.push({ type: 'pulled', car: racer.id });
    }
  }

  // Põe o carro de pé onde ele está. Em acrobacia (que precisa de embalo) volta para o começo do trecho.
  #upright(racer) {
    const { car } = racer;
    const segment = this.sim.segments[car.checkpoint + 1];
    let place = this.layout.spawn(car.checkpoint, racer.slot);
    if (!segment.piece.turbo) {
      const spot = nearest(segment.frames, car.position);
      let i = segment.frames.indexOf(spot.frame);
      const unsafe = ({ open, guide, up }) => open || guide || up.y < 0.6;
      while (i > 0 && unsafe(segment.frames[i])) i -= 1;
      const frame = segment.frames[i];
      const x = clamp(spot.x, frame.from + 1.5, frame.to - 1.5);
      place = { position: onFrame(frame, x, 0.75), rotation: basisQuat(frame.right, frame.up, frame.forward) };
    }
    car.place(place, car.checkpoint, ticks(GHOST));
    racer.idle = racer.flipped = 0;
    racer.resetAt = this.tick + ticks(RULES.resetCooldown);
  }

  #arrive(racer) {
    racer.status = 'finished';
    racer.car.braking = true;
    racer.car.ghost = ticks(60); // já chegou: não atrapalha ninguém
    racer.place = this.racers.filter((r) => r.status === 'finished').length;
    this.events.push({ type: 'finish', car: racer.id, place: racer.place });
    if (racer.place > 1) return;
    racer.points += POINTS.winner;
    this.#endsAt = Math.min(this.#endsAt, this.tick + ticks(RULES.finishWindow));
  }

  #advanceLead(k) {
    this.lead = k;
    this.#wipes = 0;
    if (!this.racers.some((r) => r.status === 'finished')) this.#endsAt = this.tick + this.#patience;
  }

  #remove(racer, status) {
    racer.status = status;
    racer.car.setActive(false);
    racer.idle = racer.flipped = 0;
  }

  #eliminate(racer, reason) {
    if (racer?.status !== 'racing') return;
    const { blame } = racer.car;
    this.#remove(racer, 'out');
    const event = { type: 'out', car: racer.id, reason };
    if (reason !== 'parado') {
      racer.stats.falls += 1;
      if (blame && blame.by !== racer.id && this.tick - blame.tick < ticks(BLAME)) {
        event.by = blame.by;
        const guilty = this.find(blame.by);
        if (guilty) guilty.stats.sabotage += 1;
      }
      this.recorder.boom(racer.id, reason, Boolean(event.by));
    }
    this.events.push(event);
  }

  #revive(racer) {
    racer.status = 'racing';
    racer.car.place(this.layout.spawn(this.lead, racer.slot), this.lead, ticks(GHOST));
    this.events.push({ type: 'back', car: racer.id });
  }

  // Todos caíram: depois de um instante, todos voltam no último checkpoint.
  #regroup() {
    const waiting = this.racers.filter((r) => r.status === 'out');
    if (waiting.length === 0 || this.racers.some((r) => r.status === 'racing')) { this.#respawnIn = 0; return; }
    this.#respawnIn ||= ticks(RULES.respawnDelay);
    this.#respawnIn -= 1;
    if (this.#respawnIn > 0) return;
    this.#wipes += 1;
    if (this.attempts !== NEVER_SKIP && this.#wipes >= this.attempts) { // acabaram as tentativas: pula, sem pontos
      if (this.lead + 1 >= this.finish) { this.over = true; return; }
      this.#advanceLead(this.lead + 1);
      this.events.push({ type: 'skip', k: this.lead });
    }
    for (const racer of waiting) this.#revive(racer);
  }

  #takeBox(car) {
    if (car.item) return;
    for (const box of this.#boxes) {
      if (box.backAt > this.tick || length(sub(box.position, car.position)) > 2.4) continue;
      box.backAt = this.tick + ticks(BOX_BACK);
      const chasing = this.sim.ahead(car).length > 0;
      car.item = pick(POWER_IDS.filter((id) => chasing || !POWERS[id].chase));
      this.events.push({ type: 'box', car: car.id });
      return;
    }
  }

  #checkEnd() {
    const playing = this.racers.filter((r) => r.status === 'racing' || r.status === 'out');
    this.#quiet = playing.every((r) => r.away || r.bot) ? this.#quiet + 1 : 0;
    if (!playing.length || this.tick >= this.#endsAt || this.#quiet > ticks(RULES.abandoned)) this.over = true;
  }

  dispose() { this.sim.dispose(); }
}
