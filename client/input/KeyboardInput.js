export class KeyboardInput {
  #keys = new Set();

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
      this.#keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.#keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.reset());
  }

  #down(...names) { return names.some((n) => this.#keys.has(n)); }
  reset() { this.#keys.clear(); }

  get steer() { return Number(this.#down('arrowright', 'd')) - Number(this.#down('arrowleft', 'a')); }
  get gas() { return this.#down('arrowup', 'w'); }
  get brake() { return this.#down('arrowdown', 's'); }
}
