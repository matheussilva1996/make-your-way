// Mensagens curtas entre servidor e navegador. O resto (estado da sala) vai em JSON comum.
const STATUS = ['racing', 'out', 'finished', 'gone'];
const ITEMS = [null, 'turbo', 'onda', 'pulo', 'escudo', 'mancha', 'missil', 'troca'];
const round = (value, k) => Math.round(value * k) / k;

// Carro no retrato: lista de números, na ordem que unpackCar lê.
export function packCar(index, racer, ack) {
  const s = racer.car.save();
  const { position: p, rotation: q, velocity: v, spin: w, input } = s;
  return [
    index, ack, STATUS.indexOf(racer.status), s.checkpoint, ITEMS.indexOf(s.item), s.turbo, s.ghost, s.shield, Number(s.braking), Number(s.active),
    round(p.x, 1000), round(p.y, 1000), round(p.z, 1000),
    round(q.x, 1e5), round(q.y, 1e5), round(q.z, 1e5), round(q.w, 1e5),
    round(v.x, 1000), round(v.y, 1000), round(v.z, 1000),
    round(w.x, 1000), round(w.y, 1000), round(w.z, 1000),
    round(s.steer, 1000), round(input.steer, 100), input.gas, input.brake,
  ];
}

export function unpackCar(row) {
  const [index, ack, status, checkpoint, item, turbo, ghost, shield, braking, active,
    px, py, pz, qx, qy, qz, qw, vx, vy, vz, wx, wy, wz, steer, inputSteer, gas, brake] = row;
  return {
    index, ack, status: STATUS[status],
    state: {
      position: { x: px, y: py, z: pz }, rotation: { x: qx, y: qy, z: qz, w: qw },
      velocity: { x: vx, y: vy, z: vz }, spin: { x: wx, y: wy, z: wz },
      steer, turbo, ghost, shield, checkpoint, item: ITEMS[item], active: Boolean(active), braking: Boolean(braking),
      input: { steer: inputSteer, gas, brake, use: 0 },
    },
  };
}

// Comandos do jogador, um por passo de física: [volante, acelerador, freio, usar poder].
export const packInput = ({ steer, gas, brake, use }) => [round(steer, 100), Number(gas), Number(brake), Number(use)];

export function unpackInput(row) {
  if (!Array.isArray(row)) return null;
  const [steer, gas, brake, use] = row.map(Number);
  if (![steer, gas, brake, use].every(Number.isFinite)) return null;
  return { steer: Math.min(1, Math.max(-1, steer)), gas: gas ? 1 : 0, brake: brake ? 1 : 0, use: use ? 1 : 0 };
}
