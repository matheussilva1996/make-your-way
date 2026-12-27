const LOCK = [160, 130, 100, 75, 55]; // graus até o fim do curso, do nível de sensibilidade 1 ao 5
const HUB = 0.18; // perto do centro (parte do diâmetro) o ângulo do dedo não diz nada

// Volante na tela: o dedo gira o volante em volta do centro e, ao soltar, ele volta sozinho.
// Conta só o quanto o dedo girou, então dá para pegar em qualquer ponto do aro.
export class WheelInput {
  #element;
  #pointer = null; // dedo que está segurando
  #last = null; // último ângulo do dedo, em graus
  #turn = 0; // quanto o volante está virado, em graus
  #lock = LOCK[2];

  constructor(element) {
    this.#element = element;
    element.addEventListener('pointerdown', (e) => {
      if (this.#pointer !== null) return;
      e.preventDefault();
      element.setPointerCapture(e.pointerId);
      this.#pointer = e.pointerId;
      this.#last = this.#angle(e);
      element.classList.add('held');
    });
    element.addEventListener('pointermove', (e) => { if (e.pointerId === this.#pointer) this.#follow(this.#angle(e)); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      element.addEventListener(type, (e) => { if (e.pointerId === this.#pointer) this.reset(); });
    }
  }

  set level(level) { this.#lock = LOCK[level - 1]; }

  get steer() { return this.#turn / this.#lock; }

  reset() {
    this.#pointer = null;
    this.#last = null;
    this.#element.classList.remove('held');
    this.#rotate(0);
  }

  #angle({ clientX, clientY }) {
    const { left, top, width, height } = this.#element.getBoundingClientRect();
    const x = clientX - left - width / 2;
    const y = clientY - top - height / 2;
    return Math.hypot(x, y) < width * HUB ? null : (Math.atan2(y, x) * 180) / Math.PI;
  }

  #follow(angle) {
    if (angle !== null && this.#last !== null) {
      const delta = ((angle - this.#last + 540) % 360) - 180; // pelo caminho mais curto
      this.#rotate(Math.max(-this.#lock, Math.min(this.#lock, this.#turn + delta)));
    }
    this.#last = angle;
  }

  #rotate(turn) {
    this.#turn = turn;
    this.#element.style.setProperty('--turn', `${turn}deg`);
  }
}
