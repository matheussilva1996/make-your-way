import { POINTS } from '#shared/config/game.js';
import { $, el } from './dom.js';

const ROW = 58; // altura de cada linha (px)
const MEDALS = ['🥇', '🥈', '🥉'];

// Ranking em barras: começa como estava antes da rodada, as barras crescem e as linhas trocam de lugar.
export class ResultsView {
  #timer;
  #key;

  constructor(send, onSkip) {
    $('#next').addEventListener('click', () => send({ t: 'next' }));
    $('#skipReplay').addEventListener('click', onSkip);
  }

  // Enquanto o replay da melhor batida passa, só ele aparece. name: quem bateu.
  replay(name) {
    this.#replaying = name !== null;
    $('[data-screen="results"]').classList.toggle('replaying', this.#replaying);
    $('#replay').hidden = !this.#replaying;
    if (name) $('#replayTitle').textContent = `🎬 Melhor batida: ${name}`;
  }
  #replaying = false;

  render(state, me) {
    if (this.#replaying) return;
    $('[data-screen="results"]').classList.toggle('final', state.final);
    this.#awards(state);
    const { rows, players, final, round, rounds, host, seconds } = state;
    $('#next').hidden = host !== me;
    $('#next').textContent = final ? 'Voltar ao menu' : 'Próxima rodada';
    $('#resultsHint').textContent = final ? (host === me ? '' : 'Esperando o anfitrião') : `Próxima rodada em até ${seconds} s`;
    const key = JSON.stringify(rows);
    if (key === this.#key) return; // só mudou o anfitrião ou alguém saiu: não repete a animação
    this.#key = key;
    $('#resultsTitle').textContent = final ? 'Resultado final' : `Ranking da rodada ${round} de ${rounds}`;
    const people = new Map(players.map((player) => [player.id, player]));
    const entries = rows.filter(({ id }) => people.has(id)).map((row) => ({ ...row, total: row.before + row.gained, player: people.get(row.id) }));
    const best = Math.max(1, ...entries.map(({ total }) => total));
    const before = [...entries].sort((a, b) => b.before - a.before);
    const after = [...entries].sort((a, b) => b.total - a.total || (a.place || 99) - (b.place || 99));

    const list = $('#bars');
    list.style.height = `${entries.length * ROW}px`;
    const lines = entries.map((entry) => this.#line(entry, me));
    list.replaceChildren(...lines);
    const arrange = (order, field) => entries.forEach((entry, i) => {
      lines[i].style.transform = `translateY(${order.indexOf(entry) * ROW}px)`;
      lines[i].querySelector('.fill').style.width = `${(entry[field] / best) * 100}%`;
    });
    arrange(before, 'before');
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      arrange(after, 'total');
      entries.forEach((entry, i) => {
        lines[i].querySelector('.rank').textContent = MEDALS[after.indexOf(entry)] ?? `${after.indexOf(entry) + 1}º`;
        this.#countUp(lines[i].querySelector('.total'), entry.before, entry.total);
      });
    }, 700);
  }

  #awards({ awards, players }) {
    const name = (id) => players.find((player) => player.id === id)?.name;
    $('#awards').replaceChildren(...awards.map(({ icon, title, text, ids }) => el('li', {},
      el('span', { text: icon }), el('div', {}, el('small', { text: title }), el('b', { text: ids.map(name).filter(Boolean).join(', ') }), el('small', { text })))));
  }

  #line({ id, gained, segments, place, before, player }, me) {
    const reason = [`${segments} ${segments === 1 ? 'trecho' : 'trechos'} × ${POINTS.segment}`, place === 1 && `${POINTS.winner} por chegar em 1º`].filter(Boolean).join(' + ');
    return el('li', { class: id === me ? 'me' : '', style: { '--color': player.color } },
      el('span', { class: 'rank' }),
      el('div', { class: 'bar' }, el('div', { class: 'fill' }),
        el('b', { class: 'who', text: player.name }), el('small', { text: gained ? `+${gained} (${reason})` : 'Sem pontos nesta rodada' })),
      el('b', { class: 'total', text: String(before) }));
  }

  #countUp(node, from, to) {
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 1100));
      node.textContent = String(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
