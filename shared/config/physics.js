// Física dos carros. Todos os carros correm iguais: a diferença é só o visual.
// Acelerações em m/s² e velocidades em m/s; a massa só importa nas batidas.
export const DT = 1 / 60;
export const WET_GRIP = 0.72; // aderência com chuva (ou neve caindo)
export const GRAVITY = 20; // o dobro do real: saltos mais secos, bons de controlar

// Quem encosta em quem (grupos de colisão do Rapier: participa << 16 | encosta em)
const TRACK = 1;
const CAR = 2;
const OBJECT = 4;
export const GROUPS = {
  track: (TRACK << 16) | CAR,
  object: (OBJECT << 16) | CAR,
  car: (CAR << 16) | TRACK | CAR | OBJECT,
  ghost: (CAR << 16) | TRACK, // recém-voltou: não bate em ninguém
  wheel: (CAR << 16) | TRACK, // raios das rodas
};

export const CAR_BODY = {
  mass: 1200,
  half: { x: 0.92, y: 0.3, z: 2.1 },
  centerY: 0.1, // centro da lataria acima da origem do carro
  massY: -0.12, // centro de massa baixo: tomba menos
  inertia: { x: 1.9, y: 2.1, z: 0.7 }, // por kg
  friction: 0.12,
  restitution: 0.35,
  rideHeight: 0.65, // altura da origem do carro sobre o chão, parado
};

export const WHEELS = [[-0.8, -1.35], [0.8, -1.35], [-0.8, 1.35], [0.8, 1.35]]; // x, z (as da frente primeiro)

export const SUSPENSION = {
  anchorY: -0.1, rayUp: 0.45, rest: 0.606,
  stiffness: 355, // por kg (≈ 3 Hz)
  damping: 23,
};

export const DRIVE = {
  accel: 17, topSpeed: 37, brake: 30, reverse: 11, reverseSpeed: 12, coast: 2.5,
  boostAccel: 42, boostSpeed: 50, // na faixa turbo e com o poder turbo
  drag: 0.0016,
  downforce: 0.012, downforceMax: 16, // cola o carro na pista conforme a velocidade
};

export const TIRES = {
  front: 1.5, rear: 1.65, // aderência (força lateral / peso na roda)
  stiffness: 0.32, // parte do escorregão corrigida por passo
  slide: 0.8, // aderência que sobra derrapando
  brakeRear: 0.7, // freando, a traseira solta: dá para entrar de lado
  rollCenter: 0.42, // altura em que a força lateral age: quanto maior, menos o carro inclina
};

export const STEERING = { max: 0.58, min: 0.045, grip: 95, rate: 9 };
export const AIR = { upright: 7, damping: 1.6, yaw: 1.2 }; // no ar o carro volta a ficar de pé sozinho
export const GUIDE = { yaw: 9, side: 5, magnet: 14 }; // loop e parafuso: alinha o carro com a pista e segura as rodas nela
