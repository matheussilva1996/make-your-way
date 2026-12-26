import { HAND } from '../../shared/config/game.js';
import { OBJECTS } from '../../shared/objects/catalog.js';
import { PIECES } from '../../shared/track/pieces/index.js';

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

const fitsAny = (layout, id) => layout.fits(id, false) || layout.fits(id, true);

// Opções de um jogador na rodada: trechos que cabem agora, sempre com um que cabe em qualquer lugar.
export function dealHand(layout) {
  const pieces = shuffle(PIECES.filter((piece) => fitsAny(layout, piece.id)));
  const safe = pieces.find((piece) => piece.safe) ?? PIECES[0];
  const others = pieces.filter((piece) => piece !== safe).slice(0, HAND.pieces - 1);
  return {
    pieces: shuffle([safe, ...others]).map(({ id }) => id),
    objects: shuffle(OBJECTS).slice(0, HAND.objects).map(({ id }) => id),
  };
}
