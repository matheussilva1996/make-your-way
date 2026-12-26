import { vec, lerp, smooth, UP } from '../math/vec.js';

export const HALF = 6; // meia largura padrão da pista (m)
const STEP = 1.5; // distância entre amostras (m)
const rad = (degrees) => (degrees * Math.PI) / 180;

// "Tartaruga" que desenha um trecho andando: cada comando avança a partir de onde o anterior parou.
// O trecho começa na origem olhando para -z e cada amostra guarda posição, topo (up), bordas e mureta.
export class TrackBuilder {
  samples = [];
  #x = 0;
  #y = 0;
  #z = 0;
  #heading = 0; // radianos, positivo para a esquerda
  #edges = [-HALF, HALF];
  #rail = 'both';

  constructor() { this.#emit(this.#position()); }

  get heading() { return this.#heading; }

  #position() { return vec(this.#x, this.#y, this.#z); }
  #forward(h = this.#heading) { return vec(-Math.sin(h), 0, -Math.cos(h)); }
  #right(h = this.#heading) { return vec(Math.cos(h), 0, -Math.sin(h)); }

  #emit(p, { up = UP, heading = this.#heading, edges = this.#edges, ...flags } = {}) {
    this.samples.push({ p, up, heading, from: edges[0], to: edges[1], rail: this.#rail, ...flags });
  }

  // Muretas daqui em diante: 'both', 'none', 'left' ou 'right'.
  rail(rail) { this.#rail = rail; return this; }

  // Passa a ter outra largura ao longo de `length` metros.
  width(half, length = 8) { return this.straight(length, { edges: [-half, half] }); }

  // Reta. dy: sobe ou desce em curva suave. bumps: ondas [quantidade, altura]. edges: novas bordas no fim.
  // sharp: rampa sem suavizar o fim (trampolim). Sem isso ela termina plana.
  straight(length, { dy = 0, bumps, edges, sharp = false, open = false, ...flags } = {}) {
    const n = Math.max(2, Math.ceil(length / STEP));
    const start = this.#position();
    const from = this.#edges;
    const dir = this.#forward();
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      let y = dy * (sharp ? t * t : smooth(t));
      if (bumps) y += bumps[1] * (1 - Math.cos(t * bumps[0] * Math.PI * 2)) / 2;
      const now = edges ? from.map((e, k) => lerp(e, edges[k], smooth(t))) : from;
      const gone = open && i < n; // a última amostra do buraco já é a outra margem
      this.#emit(vec(start.x + dir.x * length * t, start.y + y, start.z + dir.z * length * t), { edges: now, open: gone, ...flags });
    }
    if (edges) this.#edges = edges;
    return this.#moveTo(start.x + dir.x * length, start.y + dy, start.z + dir.z * length);
  }

  // Buraco: a pista some por `length` metros e continua dy mais alta ou mais baixa.
  gap(length, dy = 0) {
    return this.straight(length, { dy, open: true });
  }

  // Curva. degrees positivo = direita. bank: inclinação para dentro. dy: sobe ou desce na curva.
  // lift: levanta a borda de fora em vez de afundar a de dentro (bom em curva longa; em curva curta vira lombada).
  turn(degrees, radius, { bank = 0, dy = 0, lift: raise = true, ...flags } = {}) {
    const angle = rad(degrees);
    const side = Math.sign(angle);
    const n = Math.max(4, Math.ceil((Math.abs(angle) * radius) / STEP));
    const start = this.#position();
    const h0 = this.#heading;
    const r0 = this.#right(h0);
    const center = vec(start.x + r0.x * radius * side, 0, start.z + r0.z * radius * side);
    const ease = Math.min(0.3, 14 / (Math.abs(angle) * radius));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const h = h0 - angle * t;
      const r = this.#right(h);
      const tilt = rad(bank) * smooth(Math.min(t, 1 - t) / ease) * side;
      const lift = raise ? Math.sin(Math.abs(tilt)) * (this.#edges[1] - this.#edges[0]) / 2 : 0; // gira pela borda de dentro
      this.#emit(
        vec(center.x - r.x * radius * side, start.y + dy * smooth(t) + lift, center.z - r.z * radius * side),
        { heading: h, up: vec(r.x * Math.sin(tilt), Math.cos(tilt), r.z * Math.sin(tilt)), ...flags },
      );
    }
    this.#heading = h0 - angle;
    const r = this.#right();
    return this.#moveTo(center.x - r.x * radius * side, start.y + dy, center.z - r.z * radius * side);
  }

  // Loop em forma de gota (raio maior embaixo) que sai `drift` metros ao lado de onde entrou.
  loop(bottom, top, drift) {
    const start = this.#position();
    const dir = this.#forward();
    const right = this.#right();
    const points = [];
    let [along, y, theta] = [0, 0, 0];
    const fine = 0.05;
    while (theta < Math.PI * 2) {
      const k = lerp(1 / bottom, 1 / top, (1 - Math.cos(theta)) / 2);
      theta += k * fine;
      along += Math.cos(theta) * fine;
      y += Math.sin(theta) * fine;
      points.push([along, y, theta]);
    }
    const n = Math.ceil((points.length * fine) / 1.2);
    let end;
    for (let i = 1; i <= n; i++) {
      const [a, height, angle] = points[Math.min(points.length - 1, Math.round((i / n) * points.length))];
      const x = drift * smooth(i / n);
      end = vec(start.x + dir.x * a + right.x * x, start.y + (i === n ? 0 : height), start.z + dir.z * a + right.z * x);
      this.#emit(end, { up: vec(-dir.x * Math.sin(angle), Math.cos(angle), -dir.z * Math.sin(angle)), guide: true });
    }
    return this.#moveTo(end.x, end.y, end.z);
  }

  // Parafuso: a pista dá uma volta completa em torno do próprio eixo enquanto avança.
  roll(length, radius) {
    const start = this.#position();
    const dir = this.#forward();
    const right = this.#right();
    const n = Math.ceil(length / 1.2);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const angle = Math.PI * 2 * smooth(lerp(t, smooth(t), -0.35)); // quase constante, suave nas pontas
      const [x, y] = [Math.sin(angle) * radius, (1 - Math.cos(angle)) * radius];
      this.#emit(
        vec(start.x + dir.x * length * t + right.x * x, start.y + y, start.z + dir.z * length * t + right.z * x),
        { up: vec(-right.x * Math.sin(angle), Math.cos(angle), -right.z * Math.sin(angle)), guide: true },
      );
    }
    return this.#moveTo(start.x + dir.x * length, start.y, start.z + dir.z * length);
  }

  #moveTo(x, y, z) {
    this.#x = x; this.#y = y; this.#z = z;
    return this;
  }
}
