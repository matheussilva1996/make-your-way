// Curvas, desenhadas para a direita. turns: dá para girar (esquerda, subindo ou descendo) na hora de encaixar;
// dy é quanto a curva sobe ou desce.
export const CURVES = [
  {
    id: 'curva', name: 'Curva', hint: '90° com mureta', turns: true,
    build: (b, dy) => b.straight(10).turn(90, 26, { bank: 8, dy }).straight(14),
  },
  {
    id: 'curva-aberta', name: 'Curva aberta', hint: '45° bem suave', turns: true,
    build: (b, dy) => b.straight(10).turn(45, 60, { dy }).straight(14),
  },
  {
    id: 'curva-longa', name: 'Curva longa', hint: '90° aberta: dá para fazer de pé embaixo', turns: true,
    build: (b, dy) => b.straight(10).turn(90, 52, { bank: 10, dy }).straight(14),
  },
  {
    id: 'curva-seca', name: 'Curva seca', hint: '90° fechada e sem mureta: freie!', turns: true,
    build: (b, dy) => b.straight(14).rail('none').turn(90, 17, { dy: dy / 3 }).rail('both').straight(14),
  },
  {
    id: 'curva-quadrada', name: 'Curva quadrada', hint: 'Esquina de 90°: quase tem que parar', turns: true,
    build: (b, dy) => b.straight(18, { dy: dy / 2 }).turn(90, 9).straight(18, { dy: dy / 2 }),
  },
  {
    id: 'esquinas', name: 'Esquinas', hint: 'Duas curvas quadradas, uma para cada lado', turns: true,
    build: (b, dy) => b.straight(12).turn(90, 10).straight(32, { dy }).straight(8).turn(-90, 10).straight(14),
  },
  {
    id: 'retorno', name: 'Retorno', hint: 'Meia-volta: sai no sentido contrário', turns: true,
    build: (b, dy) => b.straight(10).turn(180, 22, { bank: 16, dy }).straight(14),
  },
  {
    id: 'curva-parede', name: 'Curva parede', hint: 'Inclinada a 48°: entre rápido', turns: true,
    build: (b, dy) => b.straight(10).rail('left').turn(90, 32, { bank: 48, dy }).rail('both').straight(14),
  },
  {
    id: 'chicane', name: 'Chicane', hint: 'Direita e esquerda sem respiro', turns: true,
    build: (b, dy) => b.straight(10).rail(dy < 0 ? 'both' : 'none').turn(55, 22, { dy: dy / 2 }).turn(-55, 22, { dy: dy / 2 }).rail('both').straight(14),
  },
  {
    id: 'serpente', name: 'Serpente', hint: 'Três curvas inclinadas', turns: true,
    build: (b, dy) => b.straight(10).turn(40, 34, { bank: 14, lift: false, dy: dy / 4 }).turn(-80, 34, { bank: 18, lift: false, dy: dy / 2 })
      .turn(40, 34, { bank: 14, lift: false, dy: dy / 4 }).straight(14),
  },
  {
    id: 'curva-s', name: 'Curva em S', hint: '90° para cada lado, inclinadas', turns: true,
    build: (b, dy) => b.straight(10).turn(90, 30, { bank: 12, dy: dy / 2 }).straight(10).turn(-90, 30, { bank: 12, dy: dy / 2 }).straight(14),
  },
  {
    id: 'grampo', name: 'Grampo', hint: 'Meia-volta bem fechada: freie muito', turns: true,
    build: (b, dy) => b.straight(18).turn(180, 14, { dy: dy / 2 }).straight(18),
  },
  {
    id: 'curva-que-fecha', name: 'Curva que fecha', hint: 'Começa aberta e vai apertando', turns: true,
    build: (b, dy) => b.straight(10).turn(45, 55, { dy: dy / 2 }).turn(45, 34, { dy: dy / 4 }).turn(45, 20, { dy: dy / 4 }).straight(14),
  },
  {
    id: 'zigue-zague', name: 'Zigue-zague', hint: 'Quatro curvas rápidas, uma para cada lado', turns: true,
    build: (b, dy) => b.straight(10).turn(45, 24, { dy: dy / 4 }).straight(8).turn(-90, 24, { dy: dy / 4 }).straight(8)
      .turn(90, 24, { dy: dy / 4 }).straight(8).turn(-45, 24, { dy: dy / 4 }).straight(14),
  },
  {
    id: 'curvao', name: 'Curvão', hint: '135° enorme e inclinado: pé embaixo', turns: true,
    build: (b, dy) => b.straight(10).turn(135, 48, { bank: 24, dy }).straight(14),
  },
  {
    id: 'ferradura', name: 'Ferradura', hint: 'Abre para um lado e dá a volta para o outro', turns: true,
    build: (b, dy) => b.straight(10).turn(-45, 26, { dy: dy / 4 }).turn(225, 28, { bank: 14, dy: dy * 0.75 }).straight(14),
  },
  {
    id: 'curva-furada', name: 'Curva furada', hint: 'Falta metade do chão, ora de um lado, ora do outro',
    build: (b) => b.straight(12).rail('none').turn(20, 40).turn(18, 40, { edges: [-6, 2.6] })
      .turn(20, 40).turn(18, 40, { edges: [-2.6, 6] }).turn(14, 40).rail('both').straight(14),
  },
  {
    id: 'caracol', name: 'Caracol', hint: 'Volta completa descendo',
    build: (b) => b.straight(10).rail('left').turn(360, 25, { bank: 22, dy: -13 }).rail('both').straight(14),
  },
  {
    id: 'caracol-sobe', name: 'Caracol que sobe', hint: 'Volta completa subindo',
    build: (b) => b.straight(10).rail('left').turn(360, 25, { bank: 22, dy: 13 }).rail('both').straight(14),
  },
  {
    id: 'espiral', name: 'Espiral descendo', hint: 'Duas voltas para baixo',
    build: (b) => b.straight(10).rail('left').turn(720, 24, { bank: 20, dy: -30 }).rail('both').straight(14),
  },
  {
    id: 'espiral-sobe', name: 'Espiral subindo', hint: 'Duas voltas para cima',
    build: (b) => b.straight(10).rail('left').turn(720, 24, { bank: 20, dy: 30 }).rail('both').straight(14),
  },
  {
    id: 'rotatoria', name: 'Rotatória', hint: 'Contorne a ilha desviando dos carros',
    traffic: { cars: 3, speed: 9, margin: 34, lanes: [-4.5, 4.5, 0] },
    build: (b) => b.straight(12).width(9, 12).turn(70, 26).turn(-140, 26).turn(70, 26).width(6, 12).straight(16),
  },
];
