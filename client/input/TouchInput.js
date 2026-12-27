const HOLD = 0.35; // segundos: segurar o acelerador mais que isso é pedal comum (solta ao tirar o dedo)

// Metade esquerda/direita da tela vira o volante; os pedais na tela freiam e aceleram.
// Acelerador contínuo: um toque rápido trava o pedal no fundo (até outro toque ou uma freada);
// segurando, ele acelera só enquanto o dedo estiver em cima.
export class TouchInput {
  #touches = new Map();
  #brakeButton;
  #gasButton;
  #gasDown = 0; // horário em que o dedo apertou o acelerador (0 = solto)
  #latched = false;
  brake = false;

  constructor(surface, brakeButton, gasButton) {
    const side = (e) => (e.clientX < window.innerWidth / 2 ? -1 : 1);
    surface.addEventListener('pointerdown', (e) => this.#touches.set(e.pointerId, side(e)));
    surface.addEventListener('pointermove', (e) => {
      if (this.#touches.has(e.pointerId)) this.#touches.set(e.pointerId, side(e));
    });
    for (const type of ['pointerup', 'pointercancel']) {
      window.addEventListener(type, (e) => this.#touches.delete(e.pointerId));
    }
    this.#brakeButton = brakeButton;
    this.#gasButton = gasButton;
    brakeButton.addEventListener('pointerdown', () => {
      this.brake = true;
      brakeButton.classList.add('pressed');
      this.#setLatch(false);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      brakeButton.addEventListener(type, () => this.#releaseBrake());
    }

    gasButton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.#latched) { this.#setLatch(false); return; } // toque com o pedal travado: solta
      this.#gasDown = performance.now();
      gasButton.classList.add('pressed');
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      gasButton.addEventListener(type, () => {
        if (!this.#gasDown) return;
        const quick = (performance.now() - this.#gasDown) / 1000 < HOLD;
        this.#gasDown = 0;
        gasButton.classList.remove('pressed');
        if (quick && type === 'pointerup') this.#setLatch(true);
      });
    }
  }

  #releaseBrake() {
    this.brake = false;
    this.#brakeButton.classList.remove('pressed');
  }

  #setLatch(on) {
    this.#latched = on;
    this.#gasButton.classList.toggle('on', on);
  }

  reset() {
    this.#touches.clear();
    this.#releaseBrake();
    this.#gasDown = 0;
    this.#gasButton.classList.remove('pressed');
    this.#setLatch(false);
  }

  get gas() { return this.#latched || this.#gasDown > 0; }

  get steer() {
    let total = 0;
    for (const s of this.#touches.values()) total += s;
    return total;
  }
}
