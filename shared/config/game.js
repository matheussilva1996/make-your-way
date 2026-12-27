// Regras da partida. O que muda por ambiente (limite de jogadores, tempos) fica em server/config.js.
export const TICK_RATE = 60; // passos de física por segundo, iguais no servidor e no navegador
export const SNAPSHOT_EVERY = 2; // passos entre dois retratos enviados aos jogadores

export const POINTS = { segment: 50, winner: 50 };

export const RULES = {
  countdown: 3.5, // segundos parados antes da largada
  respawnDelay: 1.4, // espera depois que todos caem
  catchUp: 15, // depois que o primeiro passa um checkpoint, segundos para os outros passarem; senão são levados até lá
  resetSpeed: 6, // só dá para desvirar andando mais devagar que isso (m/s): não salva quem está caindo
  resetCooldown: 3, // segundos entre dois pedidos de desvirar
  finishWindow: 20, // segundos para os outros chegarem depois do primeiro
  idle: 9, // segundos parado até ser eliminado
  idleAway: 2, // o mesmo para quem já saiu por isso e não mexeu mais: não faz os outros esperarem
  flipped: 2.5, // segundos capotado até o carro ser desvirado sozinho
  fallMargin: 11, // metros abaixo da pista em que o carro conta como caído
  secondsPerAttempt: 40, // teto de tempo sem ninguém avançar, por tentativa (não vale em "nunca pular")
  abandoned: 120, // segundos com todos ausentes até a rodada acabar
};

// O que o anfitrião escolhe na sala.
export const ROUNDS = { max: 10, initial: 3 };
export const NEVER_SKIP = 0;
// Quantas vezes todos podem cair no mesmo trecho até ele ser pulado
export const ATTEMPTS = { choices: [1, 2, 3, 5, 10, NEVER_SKIP], initial: 5 };

// Bots: o anfitrião escolhe quantos e o nível. drive vai para o piloto automático (server/game/driver.js):
// skill = velocidade nas curvas, cruise = teto em m/s, sight = a quantos metros enxerga os objetos.
export const BOTS = {
  initial: 'medio',
  levels: {
    facil: { label: 'Fácil', hint: 'Devagar e não desvia dos objetos', power: 0.004, drive: { skill: 0.7, cruise: 20, sight: 0 } },
    medio: { label: 'Médio', hint: 'Ritmo médio e desvia dos objetos', power: 0.01, drive: { skill: 0.8, cruise: 26, sight: 22 } },
    dificil: { label: 'Difícil', hint: 'Pé embaixo, desvia dos objetos e usa os poderes logo', power: 0.04, drive: { skill: 0.85, cruise: 60, sight: 22 } },
  },
};

// Muretas da pista, escolhidas pelo anfitrião.
export const WALLS = {
  initial: 'trecho',
  choices: {
    trecho: { label: 'Como o trecho', hint: 'Cada trecho com as muretas do desenho dele' },
    todas: { label: 'Em tudo', hint: 'Muretas na pista inteira' },
    nenhuma: { label: 'Sem paredes', hint: 'Nenhuma mureta: saiu da pista, caiu' },
  },
};

// Onde a pista fica, escolhido pelo anfitrião. Só muda o visual (client/world/themes.js).
export const SCENES = {
  initial: 'mar',
  choices: {
    mar: { label: '🌊 Mar', hint: 'Dia de sol sobre o oceano' },
    noite: { label: '🌙 Noite', hint: 'Lua, estrelas e muretas de neon' },
    neve: { label: '🏔️ Neve', hint: 'Montanhas e pinheiros gelados' },
    deserto: { label: '🏜️ Deserto', hint: 'Pirâmides e paredões de pedra' },
    cidade: { label: '🌆 Cidade', hint: 'Entre os prédios, no fim da tarde' },
  },
};

// Chuva muda a aderência (WET_GRIP em physics.js).
export const WEATHER = {
  initial: 'seco',
  wetChance: 0.45, // em "surpresa", chance de chover em cada rodada
  choices: {
    seco: { label: '☀️ Seco', hint: 'Aderência normal' },
    chuva: { label: '🌧️ Chuva', hint: 'Pista molhada: o carro escorrega mais (na neve, cai neve)' },
    surpresa: { label: '🎲 Surpresa', hint: 'Sorteado a cada rodada' },
  },
};

export const HAND = { pieces: 5, objects: 4 }; // opções sorteadas para cada jogador a cada rodada

export const PLAYER_COLORS = ['#ff5a36', '#2f9bff', '#ffc928', '#39c46a', '#c063ff', '#ff6fb5', '#28d4d0', '#ff9a3c', '#a7e34b', '#8f9bff'];
export const colorFor = (index) => PLAYER_COLORS[index % PLAYER_COLORS.length];
