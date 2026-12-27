import { clamp } from '#shared/math/vec.js';
import { KeyboardInput } from './KeyboardInput.js';
import { PedalInput } from './PedalInput.js';
import { TiltInput } from './TiltInput.js';
import { WheelInput } from './WheelInput.js';

export const MODES = {
  keys: { label: 'Setas do teclado', icon: '⌨️', hint: 'Setas ou WASD. Espaço usa o poder, C troca a câmera, R desvira o carro.' },
  wheel: { label: 'Volante na tela', icon: '🛞', hint: 'Gire o volante com o polegar esquerdo e use os pedais com o direito. No acelerador, um toque trava e outro solta (ou segure).' },
  tilt: { label: 'Inclinar celular', icon: '📱', hint: 'Incline o celular como um volante. No acelerador, um toque trava e outro solta (ou segure).' },
};

export const SENSITIVITY = { keys: 5, wheel: 3, tilt: 3 }; // nível inicial de cada controle
// Teclas: até onde o volante vai e quão rápido chega lá (por segundo), do nível 1 ao 5.
const REACH = [0.5, 0.62, 0.74, 0.87, 1];
const SPEED = [2, 3, 4.5, 7, Infinity];
const TILT_GAIN = [0.5, 0.7, 1, 1.4, 2]; // inclinação: quanto o celular vira o volante
const STEP = 1 / 60; // read() é chamado uma vez por passo de física

// Junta teclado, volante na tela, pedais e inclinação conforme o modo escolhido.
export class InputController {
  #keyboard = new KeyboardInput();
  #tilt = new TiltInput();
  #screenWheel;
  #pedals;
  #use = false;
  mode = 'keys';
  sens = { ...SENSITIVITY };
  #keySteer = 0; // direção das teclas, que pode subir aos poucos

  constructor(wheel, brakeButton, gasButton) {
    this.#screenWheel = new WheelInput(wheel);
    this.#pedals = new PedalInput(brakeButton, gasButton);
  }

  // Chamar dentro de um toque: o iPhone só libera o sensor assim. Devolve false se não deu.
  async setMode(mode) {
    this.mode = mode;
    return mode !== 'tilt' || this.#tilt.requestPermission();
  }

  // Começo da corrida: a posição atual do celular vira o centro do volante.
  start() {
    this.#keyboard.reset();
    this.#screenWheel.reset();
    this.#screenWheel.level = this.sens.wheel;
    this.#pedals.reset();
    this.#tilt.calibrate();
    this.#use = false;
    this.#keySteer = 0;
  }

  usePower() { this.#use = true; }

  read() {
    const pedals = this.mode !== 'keys';
    let steer = this.#ramp(this.#keyboard.steer);
    if (this.mode === 'wheel') steer += this.#screenWheel.steer;
    if (this.mode === 'tilt') steer += this.#tilt.steer * TILT_GAIN[this.sens.tilt - 1];
    const brake = this.#keyboard.brake || (pedals && this.#pedals.brake);
    const use = this.#use;
    this.#use = false;
    return { steer: Math.round(clamp(steer, -1, 1) * 100) / 100, gas: Number(this.#keyboard.gas || (pedals && this.#pedals.gas)), brake: Number(brake), use: Number(use) };
  }

  // Soltou: volta na hora. Apertou ou trocou de lado: cresce do zero na velocidade do nível.
  #ramp(target) {
    const level = this.sens.keys - 1;
    const goal = target * REACH[level];
    if (!target || Math.sign(goal) !== Math.sign(this.#keySteer)) this.#keySteer = 0;
    const step = SPEED[level] * STEP;
    this.#keySteer += clamp(goal - this.#keySteer, -step, step);
    return this.#keySteer;
  }
}
