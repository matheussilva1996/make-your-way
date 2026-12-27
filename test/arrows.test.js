// Setas na tela: qual lado o dedo aperta vira direção.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ArrowInput } from '../client/input/ArrowInput.js';

// Área de 200 px a partir de x = 100: o meio fica em 200.
function screenArrows() {
  const listeners = {};
  const classes = new Set();
  const arrows = new ArrowInput({
    addEventListener: (type, run) => { listeners[type] = run; },
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 100, width: 200 }),
    classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) },
  });
  const send = (type, clientX, pointerId = 1) => listeners[type]({ clientX, pointerId, preventDefault() {} });
  return { arrows, classes, send };
}

test('cada metade vira para o seu lado, e soltar centraliza', () => {
  const { arrows, classes, send } = screenArrows();
  assert.equal(arrows.steer, 0);
  send('pointerdown', 130);
  assert.equal(arrows.steer, -1);
  assert.deepEqual([...classes], ['left']);
  send('pointerup', 130);
  assert.equal(arrows.steer, 0);
  assert.equal(classes.size, 0);
  send('pointerdown', 270);
  assert.equal(arrows.steer, 1);
});

test('escorregar o dedo troca de lado, mesmo passando da borda', () => {
  const { arrows, send } = screenArrows();
  send('pointermove', 270); // sem apertar não vira
  assert.equal(arrows.steer, 0);
  send('pointerdown', 130);
  send('pointermove', 400);
  assert.equal(arrows.steer, 1);
});

test('com dois dedos vale o último, e soltar um volta para o outro', () => {
  const { arrows, send } = screenArrows();
  send('pointerdown', 130, 1);
  send('pointerdown', 270, 2);
  assert.equal(arrows.steer, 1);
  send('pointermove', 131, 1); // tremer o dedo antigo não rouba a vez
  assert.equal(arrows.steer, 1);
  send('pointerup', 270, 2);
  assert.equal(arrows.steer, -1);
  arrows.reset();
  assert.equal(arrows.steer, 0);
});
