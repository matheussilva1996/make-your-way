import { MODES } from '../input/InputController.js';
import { $, el } from './dom.js';
import { carGrid } from './carGrid.js';

// Sala: quem entrou, quantas rodadas, controle e carro.
export class LobbyView {
  constructor(profile, { send, onMode, onCar }) {
    this.profile = profile;
    $('#start').addEventListener('click', () => send({ t: 'start' }));
    $('#roundsLess').addEventListener('click', () => send({ t: 'rounds', rounds: this.state.rounds - 1 }));
    $('#roundsMore').addEventListener('click', () => send({ t: 'rounds', rounds: this.state.rounds + 1 }));
    $('#lobbyCars').append(carGrid(profile.car, onCar));
    $('#modes').append(...Object.entries(MODES).map(([id, { label, icon }]) => el('button', { 'data-mode': id, text: `${icon} ${label}`, on: () => onMode(id) })));
    this.showMode();
  }

  showMode(problem) {
    for (const button of $('#modes').children) button.setAttribute('aria-pressed', String(button.dataset.mode === this.profile.mode));
    $('#modeHint').textContent = problem ?? MODES[this.profile.mode].hint;
  }

  render(state, me) {
    this.state = state;
    const { players, maxPlayers, rounds, maxRounds, host } = state;
    const mine = host === me;
    $('#seats').replaceChildren(
      ...players.map((player) => el('li', { class: 'seat', style: { '--color': player.color } },
        el('img', { src: `/cars/${player.car}.webp`, alt: '', width: 480, height: 252 }),
        el('b', { text: player.name }),
        el('small', { text: [player.id === host && 'Anfitrião', player.id === me && 'Você'].filter(Boolean).join(' · ') }))),
      ...Array.from({ length: Math.max(0, maxPlayers - players.length) }, () => el('li', { class: 'seat empty', text: 'Vaga livre' })),
    );
    $('#seatCount').textContent = `${players.length} de ${maxPlayers} jogadores`;
    $('#rounds').textContent = rounds;
    $('#roundsLess').disabled = !mine || rounds <= 1;
    $('#roundsMore').disabled = !mine || rounds >= maxRounds;
    const total = players.length * rounds;
    $('#roundsHint').textContent = `A pista termina com ${total} ${total === 1 ? 'trecho' : 'trechos'}`;
    $('#start').hidden = !mine;
    $('#waitHost').hidden = mine;
    $('#waitHost').textContent = `Esperando ${players.find(({ id }) => id === host)?.name ?? 'o anfitrião'} começar`;
  }
}
