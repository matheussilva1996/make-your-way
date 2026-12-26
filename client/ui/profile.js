import { CARS } from '#shared/config/cars.js';
import { MODES } from '../input/InputController.js';

const KEY = 'make-your-way';
const touch = matchMedia('(pointer: coarse)').matches;
const defaults = { name: '', car: CARS[Math.floor(Math.random() * CARS.length)].id, mode: touch ? 'touch' : 'keys' };

// Nome, carro e controle lembrados neste aparelho (não há login).
export function loadProfile() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* guardado estragado: começa do zero */ }
  const profile = { ...defaults, ...saved };
  if (!CARS.some(({ id }) => id === profile.car)) profile.car = defaults.car;
  if (!MODES[profile.mode]) profile.mode = defaults.mode;
  return profile;
}

export const saveProfile = (profile) => localStorage.setItem(KEY, JSON.stringify(profile));
