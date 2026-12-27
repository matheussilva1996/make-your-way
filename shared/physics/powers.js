import { addScaled, clamp, length, normalize, scale, sub, UP } from '../math/vec.js';

// Poderes das caixas "?" da pista: cada carro guarda um e usa quando quiser.
// chase: só serve para quem tem alguém à frente (o líder não recebe).
export const POWERS = {
  turbo: { name: 'Turbo', icon: '🚀', ticks: 80 },
  onda: { name: 'Onda de choque', icon: '💥', radius: 15, push: 19 },
  pulo: { name: 'Pulo', icon: '🐸', jump: 10.5 },
  escudo: { name: 'Escudo', icon: '🛡️', ticks: 360 },
  mancha: { name: 'Óleo', icon: '🛢️' },
  missil: { name: 'Míssil', icon: '🎯' },
  troca: { name: 'Troca com o líder', icon: '🔀', ghost: 60, chase: true },
};
export const POWER_IDS = Object.keys(POWERS);

// Usa o poder guardado. Devolve o acontecimento, ou null se não deu (o poder continua guardado).
// sim: a simulação, para os poderes que mexem com a pista (óleo, míssil e troca).
export function usePower(car, cars, sim) {
  const power = car.item;
  const event = { type: 'power', car: car.id, power };
  if (power === 'troca') {
    const leader = sim.ahead(car).at(-1);
    if (!leader) return null;
    event.with = leader.id;
    if (leader.shield > 0) event.blocked = true;
    else swap(car, leader);
  }
  car.item = null;
  if (power === 'turbo') car.turbo = POWERS.turbo.ticks;
  if (power === 'escudo') car.shield = POWERS.escudo.ticks;
  if (power === 'pulo') car.velocity = addScaled(car.velocity, car.grounded ? car.up : UP, POWERS.pulo.jump);
  if (power === 'mancha') sim.hazards.spill(car, sim);
  if (power === 'missil') sim.hazards.launch(car, sim);
  if (power === 'onda') {
    for (const other of cars) {
      if (other === car || !other.active || other.ghost > 0 || other.shield > 0) continue;
      const away = sub(other.position, car.position);
      const strength = clamp(1.25 - length(away) / POWERS.onda.radius);
      if (strength <= 0) continue;
      other.velocity = addScaled(addScaled(other.velocity, normalize(away), POWERS.onda.push * strength), UP, 4 * strength);
      if (sim) other.blame = { by: car.id, tick: sim.tick };
    }
  }
  return event;
}

// Os dois trocam de lugar, embalo e checkpoint. Por um instante não batem em ninguém.
function swap(a, b) {
  const [from, to] = [a.save(), b.save()];
  const move = (car, { position, rotation, velocity, spin, checkpoint }) => car.load({
    ...car.save(), position, rotation, velocity, spin, checkpoint, ghost: Math.max(car.ghost, POWERS.troca.ghost),
  });
  move(a, to);
  move(b, from);
}

// Míssil acertou: o carro perde o embalo, sobe e roda.
export function blast(car) {
  car.velocity = addScaled(scale(car.velocity, 0.3), UP, 8);
  car.spin = addScaled(car.spin, car.up, 6);
}
