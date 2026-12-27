// Jogadores controlados pelo servidor: ocupam vaga na sala, montam a pista e correm com o piloto automático.
import { BOTS } from '../../shared/config/game.js';
import { CARS } from '../../shared/config/cars.js';
import { placementError, snap } from '../../shared/objects/placement.js';
import { autopilot } from './driver.js';
import { options, pick } from './hands.js';

const NAMES = ['Zé', 'Bia', 'Leo', 'Nina', 'Tião', 'Lu'];
const TRIES = 30; // lugares sorteados até achar um que aceite o objeto

// Completa um jogador recém-criado para ele virar um bot.
export function createBot(player, players) {
  const taken = new Set(players.map((p) => p.name));
  const free = NAMES.map((name) => `Bot ${name}`).find((name) => !taken.has(name));
  return Object.assign(player, {
    name: free ?? `Bot ${player.id}`, car: pick(CARS).id, send() {}, close() {},
    lane: (Math.random() - 0.5) * 6, // cada um anda numa faixa, para não saírem empilhados
  });
}

// A jogada de um bot na montagem, no mesmo formato da mensagem de um navegador.
export function botMove(layout, { step, hand }) {
  if (step === 'piece') {
    const choices = hand.pieces.flatMap((id) => options(layout, id).map((turned) => ({ id, ...turned })));
    // nada cabe: manda a primeira mesmo, e a montagem sorteia outra mão (bot não derruba a rodada)
    return { t: 'piece', ...(pick(choices) ?? { id: hand.pieces[0], flip: false, slope: 0 }) };
  }
  for (let i = 0; i < TRIES; i++) {
    const segment = 1 + Math.floor(Math.random() * layout.count);
    const target = layout.segments[segment];
    const placed = snap(target, pick(hand.objects), Math.random() * target.length, (Math.random() - 0.5) * 9);
    if (!placementError(target, placed)) return { t: 'object', id: placed.type, segment, s: placed.s, x: placed.x };
  }
  return { t: 'skip' };
}

// Comando do bot para este passo de física.
export function botInput(sim, car, { lane }, level) {
  const { drive, power } = BOTS.levels[level];
  const input = autopilot(sim, car, { ...drive, lane });
  if (car.item && Math.random() < power) input.use = 1;
  return input;
}
