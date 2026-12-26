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

  ready() {
    $('#joinButton').disabled = false;
    $('#joinButton').textContent = 'Entrar na sala';
  }

  message(text) { $('#joinMessage').textContent = text; }
}
