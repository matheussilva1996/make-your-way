// Setas na tela: a metade esquerda da área vira para a esquerda, a direita para a direita.
// Dá para escorregar o dedo de uma para a outra sem soltar; com dois dedos, vale o último que mexeu.
export class ArrowInput {
  #element;
  #fingers = new Map(); // dedo -> lado (-1 ou 1), do mais antigo ao mais novo

  constructor(element) {
    this.#element = element;
    element.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      element.setPointerCapture(e.pointerId);
      this.#press(e);
    });
    element.addEventListener('pointermove', (e) => {
      if (this.#fingers.has(e.pointerId) && this.#fingers.get(e.pointerId) !== this.#side(e)) this.#press(e);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      element.addEventListener(type, (e) => { this.#fingers.delete(e.pointerId); this.#show(); });
    }
  }

  get steer() { return [...this.#fingers.values()].at(-1) ?? 0; }

  reset() {
    this.#fingers.clear();
    this.#show();
  }

  #side({ clientX }) {
    const { left, width } = this.#element.getBoundingClientRect();
    return clientX < left + width / 2 ? -1 : 1;
  }

  #press(event) {
    this.#fingers.delete(event.pointerId); // volta para o fim da fila
    this.#fingers.set(event.pointerId, this.#side(event));
    this.#show();
  }

  #show() {
    this.#element.classList.toggle('left', this.steer < 0);
    this.#element.classList.toggle('right', this.steer > 0);
  }
}
