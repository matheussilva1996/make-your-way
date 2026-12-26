import { clamp, dot, sub, unrotate, vec, length } from '../shared/math/vec.js';
import { onFrame } from '../shared/track/frames.js';

// Piloto automático: mira num ponto à frente no meio da pista e freia nas curvas. Usado nos testes e nos robôs.
export function autopilot(sim, car, { lane = 0, skill = 1 } = {}) {
  const spot = sim.locate(car);
  const frames = [];
  for (let i = spot.segment; i < Math.min(spot.segment + 3, sim.segments.length); i++) frames.push(...sim.segments[i].frames.map((f) => ({ f, at: i })));
  const here = frames.findIndex(({ f }) => f === spot.frame);
  const speed = length(car.velocity);
  const ahead = (meters) => frames[Math.min(frames.length - 1, here + Math.max(1, Math.round(meters / 1.5)))].f;
  const aim = ahead(7 + speed * 0.32);
  const mid = (aim.from + aim.to) / 2;
  const target = unrotate(car.rotation, sub(onFrame(aim, mid + clamp(lane, aim.from - mid + 1.5, aim.to - mid - 1.5), 0), car.position));
  const steer = clamp(Math.atan2(target.x, -target.z) * 3, -1, 1);

  let limit = 60;
  for (let d = 4; d < 12 + speed * 1.1; d += 6) {
    const a = ahead(d);
    const b = ahead(d + 9);
    if (a.guide || b.guide) continue;
    const bend = Math.acos(clamp(dot(flat(a.forward), flat(b.forward)), -1, 1)) / 9;
    if (bend < 0.008) continue;
    const bank = 1 - Math.min(a.up.y, 1);
    const corner = Math.sqrt((25 + bank * 60) / bend) * skill;
    limit = Math.min(limit, Math.sqrt(corner * corner + 2 * 20 * Math.max(0, d - 6)));
  }
  return { steer, gas: speed < limit ? 1 : 0, brake: speed > limit + 1.5 ? 1 : 0, use: 0 };
}

const flat = (v) => { const l = Math.hypot(v.x, v.z) || 1; return vec(v.x / l, 0, v.z / l); };
