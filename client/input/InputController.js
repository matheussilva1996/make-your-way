import { clamp } from '#shared/math/vec.js';
import { ArrowInput } from './ArrowInput.js';
import { KeyboardInput } from './KeyboardInput.js';
import { PedalInput } from './PedalInput.js';
import { TiltInput } from './TiltInput.js';

export const MODES = {
  keys: { label: 'Setas do teclado', icon: '⌨️', hint: 'Setas ou WASD. Espaço usa o poder, C troca a câmera, R desvira o carro.' },
  arrows: { label: 'Setas na tela', icon: '↔️', hint: 'Vire com as setas no polegar esquerdo e use os pedais com o direito. No acelerador, um toque trava e outro solta (ou segure).' },
  tilt: { label: 'Inclinar celular', icon: '📱', hint: 'Incline o celular como um volante. No acelerador, um toque trava e outro solta (ou segure).' },
};

export const SENSITIVITY = { keys: 5, arrows: 4, tilt: 3 }; // nível inicial de cada controle
// Teclas e setas na tela: até onde o volante vai e quão rápido chega lá (por segundo), do nível 1 ao 5.
const REACH = [0.5, 0.62, 0.74, 0.87, 1];
const SPEED = [2, 3, 4.5, 7, Infinity];
const TILT_GAIN = [0.5, 0.7, 1, 1.4, 2]; // inclinação: quanto o celular vira o volante
const STEP = 1 / 60; // read() é chamado uma vez por passo de física

// Junta teclado, setas na tela, pedais e inclinação conforme o modo escolhido.
export class InputController {
  #keyboard = new KeyboardInput();
  #tilt = new TiltInput();
  #arrows;
  #pedals;
  #use = false;
  mode = 'keys';
  sens = { ...SENSITIVITY };
  #keySteer = 0; // direção das teclas e setas, que pode subir aos poucos

  constructor(arrows, brakeButton, gasButton) {
    this.#arrows = new ArrowInput(arrows);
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
    this.#arrows.reset();
    this.#pedals.reset();
    this.#tilt.calibrate();
    this.#use = false;
    this.#keySteer = 0;
  }

  usePower() { this.#use = true; }

  read() {
    const pedals = this.mode !== 'keys';
    const onScreen = this.mode === 'arrows' ? this.#arrows.steer : 0;
    let steer = onScreen ? this.#ramp(onScreen, this.sens.arrows) : this.#ramp(this.#keyboard.steer, this.sens.keys);
    if (this.mode === 'tilt') steer += this.#tilt.steer * TILT_GAIN[this.sens.tilt - 1];
    const brake = this.#keyboard.brake || (pedals && this.#pedals.brake);
    const use = this.#use;
    this.#use = false;
    return { steer: Math.round(clamp(steer, -1, 1) * 100) / 100, gas: Number(this.#keyboard.gas || (pedals && this.#pedals.gas)), brake: Number(brake), use: Number(use) };
  }

  // Soltou: volta na hora. Apertou ou trocou de lado: cresce do zero na velocidade do nível.
  #ramp(target, level) {
    const goal = target * REACH[level - 1];
    if (!target || Math.sign(goal) !== Math.sign(this.#keySteer)) this.#keySteer = 0;
    const step = SPEED[level - 1] * STEP;
    this.#keySteer += clamp(goal - this.#keySteer, -step, step);
    return this.#keySteer;
  }
}
