import { clamp } from '#shared/math/vec.js';
import { KeyboardInput } from './KeyboardInput.js';
import { TiltInput } from './TiltInput.js';
import { TouchInput } from './TouchInput.js';

export const MODES = {
  keys: { label: 'Setas do teclado', icon: '⌨️', hint: 'Setas ou WASD. Espaço usa o poder, C troca a câmera, R desvira o carro.' },
  touch: { label: 'Toque na tela', icon: '👆', hint: 'Toque no lado esquerdo ou direito da tela para virar. No acelerador, um toque trava e outro solta (ou segure).' },
  tilt: { label: 'Inclinar celular', icon: '📱', hint: 'Incline o celular como um volante. No acelerador, um toque trava e outro solta (ou segure).' },
};

// Junta teclado, toque e inclinação conforme o modo escolhido.
export class InputController {
  #keyboard = new KeyboardInput();
  #tilt = new TiltInput();
  #touch;
  #use = false;
  mode = 'keys';

  constructor(surface, brakeButton, gasButton) { this.#touch = new TouchInput(surface, brakeButton, gasButton); }

  // Chamar dentro de um toque: o iPhone só libera o sensor assim. Devolve false se não deu.
  async setMode(mode) {
    this.mode = mode;
    return mode !== 'tilt' || this.#tilt.requestPermission();
  }

  // Começo da corrida: a posição atual do celular vira o centro do volante.
  start() {
    this.#keyboard.reset();
    this.#touch.reset();
    this.#tilt.calibrate();
    this.#use = false;
  }

  usePower() { this.#use = true; }

  read() {
    const pedals = this.mode !== 'keys';
    let { steer } = this.#keyboard;
    if (this.mode === 'touch') steer += this.#touch.steer;
    if (this.mode === 'tilt') steer += this.#tilt.steer;
    const brake = this.#keyboard.brake || (pedals && this.#touch.brake);
    const use = this.#use;
    this.#use = false;
    return { steer: Math.round(clamp(steer, -1, 1) * 100) / 100, gas: Number(this.#keyboard.gas || (pedals && this.#touch.gas)), brake: Number(brake), use: Number(use) };
  }
}
