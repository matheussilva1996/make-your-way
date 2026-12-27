import { findPiece, variants } from '#shared/track/pieces/index.js';
import { findObject } from '#shared/objects/catalog.js';
import { $, el } from './dom.js';
import { pieceIcon } from './pieceIcon.js';

const STEP_TEXT = { piece: 'escolhendo a pista', object: 'pondo o objeto', done: 'pronto' };

// Painel da montagem: cartas de trechos e depois de objetos.
export class BuildView {
  color = '#ffffff';
  #actions = {};
  #deadline = 0;

  constructor() {
    const on = (id, name, ...args) => $(id).addEventListener('click', () => this.#actions[name]?.(...args));
    on('#flip', 'turn'); on('#confirmPiece', 'confirmPiece'); on('#confirmObject', 'confirmObject');
    on('#skipObject', 'skip'); on('#previousSegment', 'move', -1); on('#nextSegment', 'move', 1);
    setInterval(() => this.#showClock(), 250);
  }

  bind(actions) { this.#actions = actions; }

  render(state, layout, me) {
    const { step, hand, players, steps, round, rounds, seconds } = state;
    this.color = players.find(({ id }) => id === me)?.color ?? this.color;
    this.#deadline = performance.now() + seconds * 1000;
    $('#buildRound').textContent = `Rodada ${round} de ${rounds}`;
    $('#buildTitle').textContent = { piece: 'Escolha seu trecho de pista', object: 'Agora ponha um objeto na pista', done: 'Tudo pronto! Esperando os outros' }[step];
    $('#pieceStep').hidden = step !== 'piece';
    $('#objectStep').hidden = step !== 'object';
    $('#buildPlayers').replaceChildren(...players.filter(({ id, online }) => online && steps[id]).map(({ id, name, color }) => el('li', {
      class: steps[id], style: { '--color': color }, title: STEP_TEXT[steps[id]], text: `${steps[id] === 'done' ? '✓ ' : ''}${name}`,
    })));
    if (step === 'piece') this.#renderPieces(hand.pieces, layout);
    if (step === 'object') this.#renderObjects(hand.objects);
    this.#showClock();
  }

  #card(kind, id, icon, { name, hint }, crashes = false) {
    const button = el('button', { class: crashes ? 'card crashes' : 'card', 'data-id': id, on: () => this.#actions[kind](id) },
      icon, el('b', { text: name }), el('small', { text: crashes ? 'Aqui só batendo' : hint }));
    button.style.setProperty('--color', this.color);
    return button;
  }

  #renderPieces(ids, layout) {
    $('#pieces').replaceChildren(...ids.map((id) => {
      const icon = el('span', { class: 'piece-icon' });
      icon.innerHTML = pieceIcon(id, false);
      return this.#card('piece', id, icon, findPiece(id), !variants(id).some(({ flip, slope }) => layout.fits(id, flip, slope)));
    }));
  }

  #renderObjects(ids) {
    if ([...$('#objects').children].map((c) => c.dataset.id).join() === ids.join()) return; // mantém a carta marcada
    $('#objects').replaceChildren(...ids.map((id) => this.#card('object', id, el('span', { class: 'object-icon', text: findObject(id).icon }), findObject(id))));
  }

  #mark(list, id) { for (const card of $(list).children) card.setAttribute('aria-pressed', String(card.dataset.id === id)); }

  selectPiece(id, { flip = false, slope = 0, canTurn = false, crashes = false, armed = false } = {}) {
    this.#mark('#pieces', id);
    if (id) $(`#pieces [data-id="${id}"] .piece-icon`).innerHTML = pieceIcon(id, flip, slope);
    const way = [flip ? 'esquerda' : 'direita', slope > 0 && 'sobe', slope < 0 && 'desce'].filter(Boolean).join(', ');
    $('#flip').textContent = id && canTurn ? `↻ Girar (${way})` : '↻ Girar';
    $('#flip').disabled = !canTurn;
    $('#confirmPiece').disabled = !id;
    $('#confirmPiece').textContent = armed ? 'Toque de novo para bater' : crashes ? 'Vai bater!' : 'Encaixar';
    $('#confirmPiece').classList.toggle('danger', crashes);
  }

  selectObject(id) { this.#mark('#objects', id); }

  showSpot({ index, error }) {
    $('#spot').textContent = error ?? `Trecho ${index}: toque na pista para mudar o lugar`;
    $('#spot').classList.toggle('error', Boolean(error));
    $('#confirmObject').disabled = Boolean(error);
  }

  #showClock() {
    const left = Math.max(0, Math.ceil((this.#deadline - performance.now()) / 1000));
    $('#buildClock').textContent = left;
    $('#buildClock').classList.toggle('urgent', left <= 10);
  }
}
