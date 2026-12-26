const RETRY = [500, 1000, 2000, 4000]; // ms entre tentativas

// WebSocket com a sala: reconecta sozinho e volta como o mesmo jogador (a chave fica nesta aba).
export class Connection {
  onMessage = () => {};
  onStatus = () => {}; // 'on' | 'off'
  #socket;
  #profile = null;
  #tries = 0;
  #timer;

  join(profile) {
    this.#profile = profile;
    this.#open();
  }

  send(message) {
    if (this.#socket?.readyState !== WebSocket.OPEN) return false;
    this.#socket.send(JSON.stringify(message));
    return true;
  }

  // Sala cheia ou saiu: para de tentar até o jogador pedir de novo.
  stop() {
    this.#profile = null;
    clearTimeout(this.#timer);
    this.#socket?.close();
  }

  #open() {
    clearTimeout(this.#timer);
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.#socket = socket;
    socket.onopen = () => {
      this.#tries = 0;
      this.onStatus('on');
      this.send({ t: 'join', ...this.#profile, key: sessionStorage.getItem('sala') });
    };
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.t === 'welcome') sessionStorage.setItem('sala', message.key);
      this.onMessage(message);
    };
    socket.onclose = () => {
      if (socket !== this.#socket || !this.#profile) return;
      this.onStatus('off');
      this.#timer = setTimeout(() => this.#open(), RETRY[Math.min(this.#tries++, RETRY.length - 1)]);
    };
  }
}
