import { HAND } from '../../shared/config/game.js';
import { OBJECTS } from '../../shared/objects/catalog.js';
import { PIECES, variants } from '../../shared/track/pieces/index.js';

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Jeitos de encaixar um trecho agora, sem bater em nada.
export const options = (layout, id) => variants(id).filter(({ flip, slope }) => layout.fits(id, flip, slope));
export const fitsAny = (layout, id) => variants(id).some(({ flip, slope }) => layout.fits(id, flip, slope));
export const hasRoom = (layout) => PIECES.some(({ id }) => fitsAny(layout, id));

// Opções de um jogador na rodada: trechos que cabem agora, sempre com um simples e, se der, um loop e duas curvas.
export function dealHand(layout) {
  const pieces = shuffle(PIECES.filter((piece) => fitsAny(layout, piece.id)));
  const safe = pieces.find((piece) => piece.safe) ?? pieces[0] ?? PIECES[0];
  const loop = pieces.filter((piece) => piece.loop).slice(0, 1);
  const curves = pieces.filter((piece) => piece.turns && piece !== safe && !piece.loop).slice(0, 2);
  const others = pieces.filter((piece) => piece !== safe && !piece.loop && !curves.includes(piece)).slice(0, HAND.pieces - 1 - loop.length - curves.length);
  return {
    pieces: shuffle([safe, ...loop, ...curves, ...others]).map(({ id }) => id),
    objects: shuffle(OBJECTS).slice(0, HAND.objects).map(({ id }) => id),
  };
}
