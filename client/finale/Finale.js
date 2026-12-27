import { Layout } from '#shared/track/Layout.js';
import { Podium } from './Podium.js';
import { Replay } from './Replay.js';

// Fim da partida: primeiro o replay da melhor batida (se houve), depois o pódio.
export class Finale {
  #scene = null;

  // clip: gravação da batida. onPodium: chamado quando o replay acaba ou é pulado.
  constructor(game, state, layout, colors, clip, onPodium) {
    Object.assign(this, { game, state, layout, colors, onPodium });
    if (!clip) { this.skip(); return; }
    // a pista como estava na rodada da batida
    game.track.sync(new Layout(clip.layout, { walls: state.walls, wet: clip.wet }), colors, true);
    this.#scene = new Replay(game, clip, state.players);
  }

  get replaying() { return this.#scene instanceof Replay; }

  skip() {
    if (this.#scene && !this.replaying) return;
    this.#scene?.dispose();
    const { game, state, layout, colors } = this;
    game.track.sync(layout, colors, true);
    this.#scene = new Podium(game, layout, ranking(state).slice(0, 3));
    game.audio.finish();
    this.onPodium();
  }

  frame(dt) {
    if (this.replaying && this.#scene.over) this.skip();
    return this.#scene.frame(dt);
  }

  dispose() { this.#scene?.dispose(); }
}

function ranking({ rows, players }) {
  const total = new Map(rows.map(({ id, before, gained, place }) => [id, { points: before + gained, place: place || 99 }]));
  return players.filter(({ id }) => total.has(id))
    .sort((a, b) => total.get(b.id).points - total.get(a.id).points || total.get(a.id).place - total.get(b.id).place);
}
