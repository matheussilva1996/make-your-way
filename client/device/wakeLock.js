// Mantém a tela acesa enquanto se está na sala. O sistema solta a trava quando o jogo sai da frente: ao voltar, pede de novo.
let wanted = false;
let lock = null;
let asking = false;

async function ask() {
  if (!wanted || lock || asking || document.hidden || !navigator.wakeLock) return;
  asking = true;
  try {
    const got = await navigator.wakeLock.request('screen');
    got.addEventListener('release', () => { if (lock === got) lock = null; });
    lock = got;
    if (!wanted) got.release(); // saiu da sala enquanto pedia
  } catch { /* bateria fraca ou sem HTTPS: a tela segue a regra do aparelho */ }
  asking = false;
}

export function keepAwake(on) {
  wanted = on;
  if (on) ask();
  else lock?.release();
}

document.addEventListener('visibilitychange', ask);
document.addEventListener('pointerdown', ask); // se foi negado antes, um toque tenta de novo
