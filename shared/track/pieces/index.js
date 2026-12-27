import { BASIC } from './basic.js';
import { CURVES } from './curves.js';
import { STUNTS } from './stunts.js';

// Trechos que os jogadores escolhem.
export const PIECES = [...BASIC, ...CURVES, ...STUNTS];

// Trechos do jogo: ninguém escolhe e não valem ponto.
export const START = { id: 'largada', name: 'Largada', build: (b) => b.straight(46) };
export const FINISH = { id: 'chegada', name: 'Chegada', wall: true, build: (b) => b.straight(60) };

// Jeitos de girar um trecho: para os dois lados e, nas curvas, plano, subindo ou descendo.
export const variants = (id) => (byId.get(id).turns ? [0, 1, -1] : [0]).flatMap((slope) => [false, true].map((flip) => ({ flip, slope })));

const byId = new Map([...PIECES, START, FINISH].map((piece) => [piece.id, piece]));
export const findPiece = (id) => byId.get(id);
