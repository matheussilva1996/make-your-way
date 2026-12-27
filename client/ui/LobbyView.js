import { ATTEMPTS, BOTS, NEVER_SKIP, ROUNDS, SCENES, WALLS, WEATHER } from '#shared/config/game.js';
import { MODES } from '../input/InputController.js';
import { $, el } from './dom.js';
import { carGrid } from './carGrid.js';

// Escolhas do anfitrião em botões: elemento, mensagem para o servidor e opções.
const HOST_CHOICES = [['scenes', 'scene', SCENES], ['weather', 'weather', WEATHER], ['walls', 'walls', WALLS]];
const SENSITIVITY_NAMES = ['muito suave', 'suave', 'média', 'alta', 'máxima'];

// Sala: quem entrou, quantas rodadas e tentativas, controle e carro.
export class LobbyView {
  constructor(profile, { send, onMode, onCar, onSensitivity }) {
    this.profile = profile;
    $('#start').addEventListener('click', () => send({ t: 'start' }));
    $('#roundsLess').addEventListener('click', () => send({ t: 'rounds', rounds: this.state.rounds - 1 }));
    $('#roundsMore').addEventListener('click', () => send({ t: 'rounds', rounds: this.state.rounds + 1 }));
    const stepAttempts = (by) => send({ t: 'attempts', attempts: ATTEMPTS.choices[ATTEMPTS.choices.indexOf(this.state.attempts) + by] });
    $('#attemptsLess').addEventListener('click', () => stepAttempts(-1));
    $('#attemptsMore').addEventListener('click', () => stepAttempts(1));
    const stepBots = (by) => send({ t: 'bots', count: this.state.players.filter(({ bot }) => bot).length + by });
    $('#botsLess').addEventListener('click', () => stepBots(-1));
    $('#botsMore').addEventListener('click', () => stepBots(1));
    $('#botsFill').addEventListener('click', () => send({ t: 'bots', count: this.state.maxPlayers }));
    $('#botLevels').append(...Object.entries(BOTS.levels).map(([id, { label }]) => el('button', { 'data-level': id, text: label, on: () => send({ t: 'bots', level: id }) })));
    for (const [box, key, { choices }] of HOST_CHOICES) {
      $(`#${box}`).append(...Object.entries(choices).map(([id, { label }]) => el('button', { 'data-id': id, text: label, on: () => send({ t: key, [key]: id }) })));
    }
    $('#sensitivity').addEventListener('input', (event) => onSensitivity(Number(event.target.value)));
    $('#lobbyCars').append(carGrid(profile.car, onCar));
    $('#modes').append(...Object.entries(MODES).map(([id, { label, icon }]) => el('button', { 'data-mode': id, text: `${icon} ${label}`, on: () => onMode(id) })));
    this.showMode();
  }

  showMode(problem) {
    for (const button of $('#modes').children) button.setAttribute('aria-pressed', String(button.dataset.mode === this.profile.mode));
    $('#modeHint').textContent = problem ?? MODES[this.profile.mode].hint;
    this.showSensitivity();
  }

  // Cada tipo de controle guarda a sua.
  showSensitivity() {
    const level = this.profile.sens[this.profile.mode];
    $('#sensitivity').value = level;
    $('#sensitivityValue').textContent = `${level} de 5 · ${SENSITIVITY_NAMES[level - 1]}`;
  }

  render(state, me) {
    this.state = state;
    const { players, maxPlayers, rounds, attempts, host } = state;
    const mine = host === me;
    $('#seats').replaceChildren(
      ...players.map((player) => el('li', { class: 'seat', style: { '--color': player.color } },
        el('img', { src: `/cars/${player.car}.webp`, alt: '', width: 480, height: 252 }),
        el('b', { text: player.name }),
        el('small', { text: [player.bot && 'Bot', player.id === host && 'Anfitrião', player.id === me && 'Você'].filter(Boolean).join(' · ') }))),
      ...Array.from({ length: Math.max(0, maxPlayers - players.length) }, () => el('li', { class: 'seat empty', text: 'Vaga livre' })),
    );
    $('#seatCount').textContent = `${players.length} de ${maxPlayers} jogadores`;
    $('#rounds').textContent = rounds;
    $('#roundsLess').disabled = !mine || rounds <= 1;
    $('#roundsMore').disabled = !mine || rounds >= ROUNDS.max;
    const total = players.length * rounds;
    $('#roundsHint').textContent = `A pista termina com ${total} ${total === 1 ? 'trecho' : 'trechos'}`;
    this.#renderAttempts(attempts, mine);
    this.#renderBots(state, mine);
    for (const [box, key, { choices }] of HOST_CHOICES) {
      for (const button of $(`#${box}`).children) {
        button.setAttribute('aria-pressed', String(button.dataset.id === state[key]));
        button.disabled = !mine;
      }
      $(`#${box}Hint`).textContent = choices[state[key]].hint;
    }
    $('#start').hidden = !mine;
    $('#waitHost').hidden = mine;
    $('#waitHost').textContent = `Esperando ${players.find(({ id }) => id === host)?.name ?? 'o anfitrião'} começar`;
  }

  #renderBots({ players, maxPlayers, botLevel }, mine) {
    const count = players.filter(({ bot }) => bot).length;
    const full = players.length >= maxPlayers;
    $('#bots').textContent = count;
    $('#botsLess').disabled = !mine || count === 0;
    $('#botsMore').disabled = !mine || full;
    $('#botsFill').disabled = !mine || full;
    for (const button of $('#botLevels').children) {
      button.setAttribute('aria-pressed', String(button.dataset.level === botLevel));
      button.disabled = !mine;
    }
    $('#botsHint').textContent = BOTS.levels[botLevel].hint;
  }

  #renderAttempts(attempts, mine) {
    const { choices } = ATTEMPTS;
    $('#attempts').textContent = attempts === NEVER_SKIP ? 'Sem limite' : attempts;
    $('#attemptsLess').disabled = !mine || attempts === choices[0];
    $('#attemptsMore').disabled = !mine || attempts === choices.at(-1);
    $('#attemptsHint').textContent = attempts === NEVER_SKIP
      ? 'O trecho nunca é pulado: só segue quando alguém passar'
      : `Se todos caírem ${attempts} ${attempts === 1 ? 'vez' : 'vezes'} no mesmo trecho, ele é pulado`;
  }
}
