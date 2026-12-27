import { burst, hiss, tone } from './effects.js';

const GEARS = [0, 9, 17, 26, 36, 60]; // velocidade (m/s) em que cada marcha termina

// Som do jogo, todo sintetizado. Só começa depois de um toque (regra dos navegadores).
export class AudioService {
  #context;
  #out;
  #engine;
  #muted = localStorage.getItem('mudo') === '1';

  get muted() { return this.#muted; }

  start() {
    if (this.#context) { this.#context.resume(); return; }
    this.#context = new AudioContext();
    const limiter = this.#context.createDynamicsCompressor();
    this.#out = this.#context.createGain();
    this.#out.gain.value = this.#muted ? 0 : 0.8;
    this.#out.connect(limiter).connect(this.#context.destination);
    this.#engine = this.#createEngine();
    document.addEventListener('visibilitychange', () => (document.hidden ? this.#context.suspend() : this.#context.resume()));
  }

  // Chuva: um chiado baixo e contínuo.
  rain(on) {
    if (!this.#context || on === Boolean(this.#rain)) return;
    this.#rain?.stop();
    this.#rain = on ? hiss(this.#context, this.#out, 0.05) : null;
  }
  #rain = null;

  toggle() {
    this.#muted = !this.#muted;
    localStorage.setItem('mudo', this.#muted ? '1' : '0');
    if (this.#out) this.#out.gain.value = this.#muted ? 0 : 0.8;
    return this.#muted;
  }

  // Dois osciladores quase afinados e um grave, num filtro que abre com o acelerador.
  #createEngine() {
    const context = this.#context;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    const gain = context.createGain();
    gain.gain.value = 0;
    filter.connect(gain).connect(this.#out);
    const voices = [['sawtooth', 1, 0.5], ['sawtooth', 1.012, 0.4], ['square', 0.5, 0.5]].map(([type, ratio, level]) => {
      const oscillator = context.createOscillator();
      oscillator.type = type;
      const volume = context.createGain();
      volume.gain.value = level;
      oscillator.connect(volume).connect(filter);
      oscillator.start();
      return { oscillator, ratio };
    });
    return { filter, gain, voices };
  }

  engine(speed, gas, on) {
    if (!this.#engine) return;
    const gear = Math.max(1, GEARS.findIndex((top) => speed < top));
    const rev = (speed - GEARS[gear - 1]) / (GEARS[gear] - GEARS[gear - 1]);
    const pitch = 52 + rev * 62 + gear * 9;
    const now = this.#context.currentTime;
    for (const { oscillator, ratio } of this.#engine.voices) oscillator.frequency.setTargetAtTime(pitch * ratio, now, 0.05);
    this.#engine.filter.frequency.setTargetAtTime(260 + rev * 500 + gas * 650, now, 0.06);
    this.#engine.gain.gain.setTargetAtTime(on ? 0.09 + gas * 0.07 : 0, now, 0.06);
  }

  #play(sounds) { if (this.#context) for (const [make, options] of sounds) make(this.#context, this.#out, options); }

  beep(frequency, duration) { this.#play([[tone, { type: 'triangle', from: frequency, peak: 0.25, duration }]]); }
  checkpoint() { this.#play([660, 880].map((from, i) => [tone, { type: 'triangle', from, peak: 0.3, duration: 0.16, delay: i * 0.09 }])); }
  finish() { this.#play([523, 659, 784, 1047].map((from, i) => [tone, { type: 'triangle', from, peak: 0.35, duration: 0.3, delay: i * 0.12 }])); }
  bounce(level) { this.#play([[tone, { from: 140, to: 520, peak: 0.6 * level, duration: 0.28 }], [tone, { type: 'square', from: 90, to: 260, peak: 0.12 * level, duration: 0.2 }]]); }

  crash(level) {
    this.#play([
      [burst, { from: 2600, to: 500, q: 0.7, peak: 0.7 * level, duration: 0.22 }],
      [tone, { from: 120, to: 45, peak: 0.8 * level, duration: 0.25 }],
    ]);
  }

  explosion(level) {
    this.#play([
      [burst, { type: 'lowpass', from: 1600, to: 70, peak: 1.1 * level, duration: 0.9 }],
      [tone, { from: 100, to: 28, peak: 0.9 * level, duration: 0.6 }],
    ]);
  }

  power(id, level) {
    if (id === 'turbo') this.#play([[burst, { type: 'highpass', from: 500, to: 4500, peak: 0.5 * level, attack: 0.05, duration: 0.8 }]]);
    else if (id === 'onda') this.#play([[tone, { from: 320, to: 40, peak: 0.9 * level, duration: 0.5 }], [burst, { type: 'lowpass', from: 3000, to: 120, peak: 0.6 * level, duration: 0.45 }]]);
    else if (id === 'missil') this.#play([[burst, { type: 'bandpass', from: 700, to: 2600, peak: 0.7 * level, attack: 0.03, duration: 0.7 }]]);
    else if (id === 'escudo') this.#play([[tone, { type: 'triangle', from: 300, to: 900, peak: 0.35 * level, duration: 0.45 }]]);
    else if (id === 'mancha') this.#play([[tone, { from: 260, to: 90, peak: 0.5 * level, duration: 0.3 }]]);
    else if (id === 'troca') this.#play([[tone, { type: 'triangle', from: 300, to: 1100, peak: 0.35 * level, duration: 0.25 }], [tone, { type: 'triangle', from: 1100, to: 300, peak: 0.35 * level, duration: 0.25, delay: 0.2 }]]);
    else this.bounce(level);
  }
}
