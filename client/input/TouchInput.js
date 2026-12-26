const HOLD = 0.35; // segundos: segurar o acelerador mais que isso é pedal comum (solta ao tirar o dedo)
const ENDS = ['pointerup', 'pointercancel', 'pointerleave'];

// Metade esquerda/direita da tela vira o volante; os pedais freiam e aceleram.
// O acelerador começa travado no fundo: um toque rápido solta ou trava; segurando, acelera só com o dedo em cima.
export class TouchInput {
  brake = false;
  #touches = new Map();
  #gasDown = 0; // horário em que o dedo apertou o acelerador (0 = solto)
  #latched = true;
  #gasButton;

  constructor(surface, brakeButton, gasButton) {
    this.#gasButton = gasButton;
    const side = (e) => (e.clientX < window.innerWidth / 2 ? -1 : 1);
    surface.addEventListener('pointerdown', (e) => this.#touches.set(e.pointerId, side(e)));
    surface.addEventListener('pointermove', (e) => { if (this.#touches.has(e.pointerId)) this.#touches.set(e.pointerId, side(e)); });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => this.#touches.delete(e.pointerId));

    const press = (on) => () => { this.brake = on; brakeButton.classList.toggle('pressed', on); };
    brakeButton.addEventListener('pointerdown', press(true));
    for (const type of ENDS) brakeButton.addEventListener(type, press(false));
    gasButton.addEventListener('pointerdown', () => { this.#gasDown = performance.now(); });
    for (const type of ENDS) gasButton.addEventListener(type, () => this.#releaseGas(type === 'pointerup'));
  }

  #releaseGas(tapped) {
    if (!this.#gasDown) return;
    const quick = (performance.now() - this.#gasDown) / 1000 < HOLD;
    this.#gasDown = 0;
    this.#latch(quick && tapped ? !this.#latched : false);
  }

  #latch(on) {
    this.#latched = on;
    this.#gasButton.classList.toggle('on', on);
  }

  reset() {
    this.#touches.clear();
    this.brake = false;
    this.#gasDown = 0;
    this.#latch(true);
  }

  get gas() { return this.#latched || this.#gasDown > 0; }
  get steer() { return [...this.#touches.values()].reduce((sum, side) => sum + side, 0); }
}
