import { clamp, dot, sub, unrotate, vec, length } from '../../shared/math/vec.js';
import { onFrame } from '../../shared/track/frames.js';
import { findObject } from '../../shared/objects/catalog.js';
import { fireOn, phaseOf } from '../../shared/objects/motion.js';
import { TICK_RATE } from '../../shared/config/game.js';

const DODGE = 3.6; // metros ao lado do objeto

// Piloto automático: mira num ponto à frente no meio da pista e freia nas curvas. Usado nos testes e nos robôs.
export function autopilot(sim, car, { lane = 0, skill = 1, cruise = 60, sight = 0 } = {}) {
  const spot = sim.locate(car);
  const frames = [];
  for (let i = spot.segment; i < Math.min(spot.segment + 3, sim.segments.length); i++) frames.push(...sim.segments[i].frames.map((f) => ({ f, at: i })));
  const here = frames.findIndex(({ f }) => f === spot.frame);
  const speed = length(car.velocity);
  const ahead = (meters) => frames[Math.min(frames.length - 1, here + Math.max(1, Math.round(meters / 1.5)))].f;
  const aim = ahead(7 + speed * 0.32);
  const seen = sight ? lookOut(sim, spot, speed, sight) : null;
  if (seen?.lane !== undefined) lane = seen.lane;
  const mid = (aim.from + aim.to) / 2;
  const target = unrotate(car.rotation, sub(onFrame(aim, mid + clamp(lane, aim.from - mid + 1.5, aim.to - mid - 1.5), 0), car.position));
  const steer = clamp(Math.atan2(target.x, -target.z) * 3, -1, 1);

  // Perto de salto, loop ou faixa turbo o limite de cruzeiro não vale: sem embalo não se passa.
  let limit = needsSpeed(frames, here) ? 60 : cruise;
  for (let d = 4; d < 12 + speed * 1.1; d += 6) {
    const a = ahead(d);
    const b = ahead(d + 9);
    if (a.guide || b.guide) continue;
    const bend = Math.acos(clamp(dot(flat(a.forward), flat(b.forward)), -1, 1)) / 9;
    if (bend < 0.008) continue;
    const bank = 1 - Math.min(a.up.y, 1);
    const corner = Math.sqrt(((25 + bank * 60) * sim.grip) / bend) * skill; // na chuva, mais devagar
    limit = Math.min(limit, Math.sqrt(corner * corner + 2 * 20 * Math.max(0, d - 6)));
  }
  if (seen?.wait) limit = 0;
  return { steer, gas: speed < limit ? 1 : 0, brake: speed > limit + 1.5 ? 1 : 0, use: 0 };
}

// Objetos até `sight` metros à frente: desvia dos que ocupam um lado, passa por cima do turbo e espera o fogo apagar.
function lookOut(sim, spot, speed, sight) {
  let base = -spot.s;
  for (let i = spot.segment; i < Math.min(spot.segment + 2, sim.segments.length); i++) {
    const segment = sim.segments[i];
    for (const placed of segment.entry.objects) {
      const distance = base + placed.s;
      if (distance < 2 || distance > sight) continue;
      const object = findObject(placed.type);
      if (object.turbo) return { lane: placed.x };
      if (object.cycle) {
        const arrival = sim.tick + Math.round((distance / Math.max(speed, 8)) * TICK_RATE);
        if (distance < 6 + speed * speed / 40 && fireOn(object, arrival, phaseOf(i, placed.s))) return { wait: true };
      }
      if (!object.wide) return { lane: placed.x > 0 ? placed.x - DODGE : placed.x + DODGE };
    }
    base += segment.length;
  }
  return null;
}

const flat = (v) => { const l = Math.hypot(v.x, v.z) || 1; return vec(v.x / l, 0, v.z / l); };

const needsSpeed = (frames, here) => frames.slice(Math.max(0, here - 8), here + 40).some(({ f }) => f.turbo || f.guide || f.open);
