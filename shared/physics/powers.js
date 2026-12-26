import { addScaled, clamp, length, normalize, sub, UP } from '../math/vec.js';

// Poderes das caixas "?" da pista: cada carro guarda um e usa quando quiser.
export const POWERS = {
  turbo: { name: 'Turbo', icon: '🚀', ticks: 80 },
  onda: { name: 'Onda de choque', icon: '💥', radius: 15, push: 19 },
  pulo: { name: 'Pulo', icon: '🐸', jump: 10.5 },
};
export const POWER_IDS = Object.keys(POWERS);

export function usePower(car, cars) {
  const id = car.item;
  car.item = null;
  if (id === 'turbo') car.turbo = POWERS.turbo.ticks;
  if (id === 'pulo') car.velocity = addScaled(car.velocity, car.grounded ? car.up : UP, POWERS.pulo.jump);
  if (id === 'onda') {
    for (const other of cars) {
      if (other === car || !other.active || other.ghost > 0) continue;
      const away = sub(other.position, car.position);
      const strength = clamp(1.25 - length(away) / POWERS.onda.radius);
      if (strength <= 0) continue;
      other.velocity = addScaled(addScaled(other.velocity, normalize(away), POWERS.onda.push * strength), UP, 4 * strength);
    }
  }
  return id;
}
