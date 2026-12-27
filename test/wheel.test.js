// Volante na tela: o quanto o dedo gira vira direção.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WheelInput } from '../client/input/WheelInput.js';

const SIZE = 200;
function screenWheel(level = 3) {
  const element = Object.assign(new EventTarget(), {
    style: { setProperty() {} }, classList: { add() {}, remove() {} }, setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: SIZE, height: SIZE }),
  });
  const wheel = new WheelInput(element);
  wheel.level = level;
  const fire = (type, x, y, pointerId = 1) => element.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: y, pointerId }));
  // graus a partir do topo do volante, no sentido do relógio
  const at = (type, degrees, pointerId, radius = 80) => {
    const a = ((degrees - 90) * Math.PI) / 180;
    fire(type, SIZE / 2 + Math.cos(a) * radius, SIZE / 2 + Math.sin(a) * radius, pointerId);
  };
  return { wheel, at };
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test('girar para a direita vira para a direita, de onde quer que pegue', () => {
  for (const grab of [0, 90, 180, 265]) {
    const { wheel, at } = screenWheel();
    at('pointerdown', grab);
    near(wheel.steer, 0);
    at('pointermove', grab + 50);
    near(wheel.steer, 0.5);
    at('pointermove', grab - 50);
    near(wheel.steer, -0.5);
  }
});

test('para no fim do curso, responde na hora ao voltar e centraliza ao soltar', () => {
  const { wheel, at } = screenWheel();
  at('pointerdown', 0);
  for (const angle of [60, 120, 170]) at('pointermove', angle);
  near(wheel.steer, 1);
  at('pointermove', 120);
  near(wheel.steer, 0.5);
  at('pointerup', 120);
  near(wheel.steer, 0);
});

test('outro dedo não mexe no volante, e passar pelo centro não dá tranco', () => {
  const { wheel, at } = screenWheel();
  at('pointerdown', 0);
  at('pointerdown', 90, 2);
  at('pointermove', 140, 2);
  at('pointerup', 140, 2);
  near(wheel.steer, 0);
  at('pointermove', 0, 1, 10);
  at('pointermove', 180, 1);
  near(wheel.steer, 0);
});

test('sensibilidade maior vira mais com o mesmo giro', () => {
  const steer = [1, 2, 3, 4, 5].map((level) => {
    const { wheel, at } = screenWheel(level);
    at('pointerdown', 0);
    at('pointermove', 40);
    return wheel.steer;
  });
  assert.deepEqual(steer, [...steer].sort((a, b) => a - b));
});
