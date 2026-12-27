// Objetos que os jogadores põem na pista. Medidas em metros, no espaço do objeto: x para a direita da pista,
// y para cima e -z para a frente.
// area: caixa em que o objeto age (meia largura, altura, meio comprimento). wide: ocupa a largura toda da pista.
// open: vento e aderência onde não há mureta do lado para onde ele sopra (dá para passar contraesterçando).
// solid: corpo que bate no carro (SolidObjects.js). Os outros só agem na área (effects.js).
export const OBJECTS = [
  { id: 'borracha', name: 'Borracha', icon: '🟠', hint: 'Encostou, voou longe', radius: 1.25, kick: 21, lift: 5 },
  { id: 'gelo', name: 'Gelo', icon: '🧊', hint: 'Quase sem aderência', area: { x: 6, y: 1.6, z: 7 }, wide: true, grip: 0.1 },
  { id: 'ventilador', name: 'Ventilador', icon: '🌀', hint: 'Sopra os carros para o outro lado', area: { x: 12, y: 3.4, z: 5.5 }, wide: true, wind: 38, grip: 0.15, open: { wind: 26, grip: 0.3 } },
  { id: 'fogo', name: 'Fogo', icon: '🔥', hint: 'Queima quem passar com ele aceso', area: { x: 2.6, y: 2.6, z: 1.3 }, cycle: { on: 1.5, off: 1.5 } },
  { id: 'barra', name: 'Barra giratória', icon: '🌪️', hint: 'Gira e varre a pista', solid: 'spinner', reach: 4.6, spin: 1.9 },
  { id: 'parede', name: 'Parede móvel', icon: '🧱', hint: 'Vai e volta de um lado ao outro', solid: 'slider', travel: 3.4, period: 3.6, wide: true },
  { id: 'martelo', name: 'Martelo', icon: '🔨', hint: 'Pêndulo que arremessa para fora', solid: 'hammer', length: 6, swing: 1.15, period: 2.8, wide: true },
  { id: 'mola', name: 'Mola', icon: '🦘', hint: 'Joga o carro para o alto', area: { x: 1.7, y: 1.1, z: 1.5 }, jump: 12 },
  { id: 'turbo', name: 'Turbo', icon: '⚡', hint: 'Acelera quem passar em cima', area: { x: 1.9, y: 1.3, z: 3.2 }, turbo: 26 },
  { id: 'oleo', name: 'Óleo', icon: '🛢️', hint: 'O carro roda', area: { x: 2.2, y: 1.2, z: 2.2 }, twist: 5.5 },
];

// Não é sorteado para ninguém: vem junto com o trecho (rotatória).
export const TRAFFIC = { id: 'transito', name: 'Trânsito', solid: 'traffic' };

const byId = new Map([...OBJECTS, TRAFFIC].map((object) => [object.id, object]));
export const findObject = (id) => byId.get(id);
