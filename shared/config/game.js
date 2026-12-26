// Regras da partida. O que muda por ambiente (limite de jogadores, tempos) fica em server/config.js.
export const TICK_RATE = 60; // passos de física por segundo, iguais no servidor e no navegador
export const SNAPSHOT_EVERY = 2; // passos entre dois retratos enviados aos jogadores

export const POINTS = { segment: 50, winner: 50 };

export const RULES = {
  countdown: 3.5, // segundos parados antes da largada
  respawnDelay: 1.4, // espera depois que todos caem
  leash: 2, // quem fica tantos checkpoints atrás do líder é eliminado (volta no próximo checkpoint)
  finishWindow: 20, // segundos para os outros chegarem depois do primeiro
  idle: 9, // segundos parado até ser eliminado
  idleAway: 2, // o mesmo para quem já saiu por isso e não mexeu mais: não faz os outros esperarem
  flipped: 2.5, // segundos de cabeça para baixo até explodir
  fallMargin: 11, // metros abaixo da pista em que o carro conta como caído
  secondsPerAttempt: 40, // teto de tempo sem ninguém avançar, por tentativa (não vale em "nunca pular")
  abandoned: 120, // segundos com todos ausentes até a rodada acabar
};

// O que o anfitrião escolhe na sala.
export const ROUNDS = { max: 10, initial: 3 };
export const NEVER_SKIP = 0;
// Quantas vezes todos podem cair no mesmo trecho até ele ser pulado
export const ATTEMPTS = { choices: [1, 2, 3, 5, 10, NEVER_SKIP], initial: 5 };

export const HAND = { pieces: 5, objects: 4 }; // opções sorteadas para cada jogador a cada rodada

export const PLAYER_COLORS = ['#ff5a36', '#2f9bff', '#ffc928', '#39c46a', '#c063ff', '#ff6fb5', '#28d4d0', '#ff9a3c', '#a7e34b', '#8f9bff'];
export const colorFor = (index) => PLAYER_COLORS[index % PLAYER_COLORS.length];
