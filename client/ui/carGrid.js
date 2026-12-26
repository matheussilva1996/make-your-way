import { CARS } from '#shared/config/cars.js';
import { el } from './dom.js';

// Garagem: todos os carros, liberados.
export function carGrid(selected, onPick) {
  const grid = el('div', { class: 'cars' });
  const buttons = CARS.map(({ id, name }) => el('button', {
    class: 'car', 'aria-pressed': String(id === selected),
    on: () => {
      buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.id === id)));
      onPick(id);
    },
    'data-id': id,
  }, el('img', { src: `/cars/${id}.webp`, alt: '', loading: 'lazy', width: 480, height: 252 }), el('span', { text: name })));
  grid.append(...buttons);
  return grid;
}
