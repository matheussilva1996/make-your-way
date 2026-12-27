import { POWERS } from '#shared/physics/powers.js';
import { $, el } from './dom.js';

const FEED_TIME = 3200; // ms de cada aviso
const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };

// Painel da corrida.
export class Hud {
  #info = {};
  #lastCount = null;
  onCount = () => {}; // número da contagem mudou (3, 2, 1, 0 = largada)

  start(info) {
    this.#info = info;
    this.#lastCount = null;
    $('#feed').replaceChildren();
    $('#hud').dataset.mode = info.mode;
    set($('#hudRound'), `Rodada ${info.round} de ${info.rounds}`);
  }

  stop() { set($('#count'), ''); }

  update({ speed, segment, item, status, watching, countdown, timeLeft, order }) {
    set($('#speed'), String(Math.round(speed)));
    set($('#segment'), `Trecho ${segment} de ${this.#info.total}`);
    const power = POWERS[item];
    $('#power').hidden = !power;
    if (power) { set($('#powerIcon'), power.icon); set($('#powerName'), power.name); }
    $('#behind').hidden = !timeLeft;
    if (timeLeft) set($('#behind'), `Passe o checkpoint em ${timeLeft} s`);
    set($('#watch'), watching ? `${status === 'spectator' ? 'Você entra na próxima rodada. ' : 'Você volta no próximo checkpoint. '}Assistindo ${watching}` : '');
    this.#countdown(countdown);
    this.#standings(order);
  }

  #countdown(seconds) {
    const count = seconds > 3 ? null : Math.max(0, Math.ceil(seconds));
    if (count === this.#lastCount) return;
    this.#lastCount = count;
    set($('#count'), count === null ? '' : count ? String(count) : 'JÁ!');
    $('#count').classList.remove('pop');
    void $('#count').offsetWidth; // recomeça a animação
    $('#count').classList.add('pop');
    if (count === 0) setTimeout(() => { if (this.#lastCount === 0) set($('#count'), ''); }, 700);
    if (count !== null) this.onCount(count);
  }

  #standings(order) {
    const key = order.map(({ id, status, checkpoint }) => `${id}${status}${checkpoint}`).join();
    if (key === $('#standings').dataset.key) return;
    $('#standings').dataset.key = key;
    $('#standings').replaceChildren(...order.map(({ id, status, checkpoint }) => {
      const { name, color } = this.#info.players.get(id);
      const mark = { racing: String(checkpoint), out: '💥', finished: '🏁', gone: '…' }[status];
      return el('li', { class: `${status} ${id === this.#info.me ? 'me' : ''}`, style: { '--color': color } }, el('span', { text: name }), el('b', { text: mark }));
    }));
  }

  feed(text, strong = false) {
    const line = el('p', { text, class: strong ? 'strong' : '' });
    $('#feed').append(line);
    while ($('#feed').children.length > 4) $('#feed').firstChild.remove();
    setTimeout(() => line.remove(), FEED_TIME);
  }

  points(amount, why = 'trecho completo') {
    const pop = el('p', { class: 'points', text: `+${amount} ${why}` });
    $('#pops').append(pop);
    setTimeout(() => pop.remove(), 1400);
  }
}
