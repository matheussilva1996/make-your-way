import { QUALITY, suggestQuality } from '../world/quality.js';
import { CARS } from '#shared/config/cars.js';
import { MODES, SENSITIVITY } from '../input/InputController.js';

const KEY = 'make-your-way';
const touch = matchMedia('(pointer: coarse)').matches;
const defaults = { name: '', car: CARS[Math.floor(Math.random() * CARS.length)].id, mode: touch ? 'arrows' : 'keys' };

// Nome, carro e controle lembrados neste aparelho (não há login).
export function loadProfile() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* guardado estragado: começa do zero */ }
  const profile = { ...defaults, ...saved };
  if (!CARS.some(({ id }) => id === profile.car)) profile.car = defaults.car;
  if (!MODES[profile.mode]) profile.mode = defaults.mode;
  if (!QUALITY[profile.quality]) profile.quality = suggestQuality();
  profile.haptics = profile.haptics !== false;
  // sensibilidade de 1 a 5 por tipo de controle; o padrão é o comportamento de sempre
  profile.sens = Object.fromEntries(Object.entries(SENSITIVITY).map(([mode, initial]) => {
    const level = profile.sens?.[mode];
    return [mode, Number.isInteger(level) && level >= 1 && level <= 5 ? level : initial];
  }));
  return profile;
}

export const saveProfile = (profile) => localStorage.setItem(KEY, JSON.stringify(profile));
