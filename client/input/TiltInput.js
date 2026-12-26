const DEAD_ZONE = 2; // graus
const FULL_TURN = 18;

// Acelerômetro / giroscópio do celular.
export class TiltInput {
  #tilt = null;
  #zero = null;

  constructor() {
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null) return;
      const angle = screen.orientation?.angle ?? window.orientation ?? 0;
      if (angle === 90) this.#tilt = e.beta;
      else if (angle === 270 || angle === -90) this.#tilt = -e.beta;
      else this.#tilt = e.gamma;
    });
  }

  // Precisa ser chamado dentro de um toque (exigência do iPhone).
  async requestPermission() {
    const Event = window.DeviceOrientationEvent;
    if (!Event) return false;
    if (typeof Event.requestPermission !== 'function') return true;
    try {
      return (await Event.requestPermission()) === 'granted';
    } catch {
      return false;
    }
  }

  calibrate() { this.#zero = this.#tilt; }

  get hasSignal() { return this.#tilt != null; }

  get steer() {
    if (this.#tilt == null) return 0;
    this.#zero ??= this.#tilt;
    const delta = this.#tilt - this.#zero;
    if (Math.abs(delta) <= DEAD_ZONE) return 0;
    return (delta - Math.sign(delta) * DEAD_ZONE) / FULL_TURN;
  }
}
