import { $ } from './dom.js';
import { carGrid } from './carGrid.js';

// Primeira tela: nome, carro e entrar.
export class JoinView {
  #name = $('#name');

  constructor(profile, onJoin) {
    this.#name.value = profile.name;
    $('#joinCars').append(carGrid(profile.car, (car) => { profile.car = car; }));
    $('#joinForm').addEventListener('submit', (event) => {
      event.preventDefault();
      profile.name = this.#name.value.trim() || 'Piloto';
      this.message('');
      onJoin(profile);
    });
  }

  ready() { this.waiting(false); }

  // Saiu no meio de uma partida: o botão volta quando a sala reiniciar.
  waiting(on) {
    $('#joinButton').disabled = on;
    $('#joinButton').textContent = on ? 'Esperando a partida acabar' : 'Entrar na sala';
    $('#waitRoom').hidden = !on;
  }

  message(text) { $('#joinMessage').textContent = text; }
}
