const HOLD = 0.35; // segundos: segurar o acelerador mais que isso é pedal comum (solta ao tirar o dedo)

// Pedais na tela: freio e acelerador.
// Acelerador contínuo: um toque rápido trava o pedal no fundo (até outro toque ou uma freada);
// segurando, ele acelera só enquanto o dedo estiver em cima.
export class PedalInput {
  #brakeButton;
  #gasButton;
  #gasDown = 0; // horário em que o dedo apertou o acelerador (0 = solto)
  #latched = false;
  brake = false;

  constructor(brakeButton, gasButton) {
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
    this.#releaseBrake();
    this.#gasDown = 0;
    this.#gasButton.classList.remove('pressed');
    this.#setLatch(false);
  }

  get gas() { return this.#latched || this.#gasDown > 0; }
}
