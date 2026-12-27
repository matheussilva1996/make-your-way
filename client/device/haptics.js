// Vibração do celular. O Android vibra; o Safari do iPhone não oferece isso para sites, e aí nada acontece.
const PATTERNS = {
  crash: (force) => Math.round(25 + force * 75),
  out: () => [120, 50, 200],
  checkpoint: () => 40,
  power: () => [25, 30, 60],
  box: () => 20,
  hit: () => [90, 40, 120],
  finish: () => [60, 50, 60, 50, 160],
};
export const canVibrate = typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;
let on = true;

export const setHaptics = (enabled) => { on = enabled; if (canVibrate && !enabled) navigator.vibrate(0); };
export const buzz = (kind, force = 1) => { if (on && canVibrate) navigator.vibrate(PATTERNS[kind](force)); };
