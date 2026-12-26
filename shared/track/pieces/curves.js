// Curvas, todas para a direita: o jogador pode espelhar na hora de encaixar.
export const CURVES = [
  {
    id: 'curva', name: 'Curva', hint: '90° com mureta',
    build: (b) => b.straight(10).turn(90, 26, { bank: 8 }).straight(14),
  },
  {
    id: 'curva-seca', name: 'Curva seca', hint: '90° fechada e sem mureta: freie!',
    build: (b) => b.straight(14).rail('none').turn(90, 17).rail('both').straight(14),
  },
  {
    id: 'curva-parede', name: 'Curva parede', hint: 'Inclinada a 48°: entre rápido',
    build: (b) => b.straight(10).rail('left').turn(90, 32, { bank: 48 }).rail('both').straight(14),
  },
  {
    id: 'chicane', name: 'Chicane', hint: 'Direita e esquerda sem respiro',
    build: (b) => b.straight(10).rail('none').turn(55, 22).turn(-55, 22).rail('both').straight(14),
  },
  {
    id: 'serpente', name: 'Serpente', hint: 'Três curvas inclinadas',
    build: (b) => b.straight(10).turn(40, 34, { bank: 14, lift: false }).turn(-80, 34, { bank: 18, lift: false }).turn(40, 34, { bank: 14, lift: false }).straight(14),
  },
  {
    id: 'caracol', name: 'Caracol', hint: 'Volta completa descendo',
    build: (b) => b.straight(10).rail('left').turn(360, 25, { bank: 22, dy: -13 }).rail('both').straight(14),
  },
  {
    id: 'caracol-sobe', name: 'Caracol que sobe', hint: 'Volta completa subindo',
    build: (b) => b.straight(10).rail('left').turn(360, 25, { bank: 22, dy: 13 }).rail('both').straight(14),
  },
];
