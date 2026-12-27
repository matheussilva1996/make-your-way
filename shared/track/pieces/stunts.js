// Acrobacias. turbo: [distância, comprimento] das faixas que aceleram o carro, para dar para passar mesmo
// largando parado no checkpoint. loop: cada jogador recebe sempre um destes entre as opções.
export const STUNTS = [
  {
    id: 'queijo', name: 'Queijo suíço', hint: 'Buracos dos dois lados: ziguezagueie',
    build: (b) => b.straight(14).rail('none').straight(8, { edges: [-6, 1] }).straight(10).straight(8, { edges: [-6, 6] })
      .straight(6).straight(8, { edges: [-1, 6] }).straight(10).straight(8, { edges: [-6, 6] })
      .straight(6).straight(8, { edges: [-6, 1] }).straight(10).straight(8, { edges: [-6, 6] }).rail('both').straight(14),
  },
  {
    id: 'loop', name: 'Loop', hint: 'Sem velocidade você despenca do alto', loop: true,
    turbo: [[12, 20]],
    build: (b) => b.straight(26).width(4, 10).loop(15, 8.5, 11).width(6, 8).straight(12),
  },
  {
    id: 'loop-duplo', name: 'Loop duplo', hint: 'Dois loops seguidos', loop: true,
    turbo: [[12, 20], [130, 18]],
    build: (b) => b.straight(26).width(4, 10).loop(15, 8.5, 11).straight(26).loop(15, 8.5, 11).width(6, 8).straight(12),
  },
  {
    id: 'curva-loop', name: 'Curva com loop', hint: 'Faça a curva e já entre no loop', turns: true, loop: true,
    turbo: [[72, 20]],
    build: (b, dy) => b.straight(10).turn(90, 30, { bank: 10, dy }).straight(30).width(4, 10).loop(15, 8.5, 11).width(6, 8).straight(12),
  },
  {
    id: 'parafuso', name: 'Parafuso', hint: 'A pista gira 360° e o carro vai junto',
    turbo: [[12, 20]],
    build: (b) => b.straight(26).width(4.4, 10).roll(80, 5).width(6, 8).straight(14),
  },
  {
    id: 'salto', name: 'Salto', hint: 'Rampa, buraco e pouso',
    turbo: [[12, 14]],
    build: (b) => b.straight(28).rail('none').straight(12, { dy: 2.6, sharp: true }).gap(20, -3.6).straight(14, { dy: -1 }).rail('both').straight(26),
  },
  {
    id: 'salto-mortal', name: 'Salto gigante', hint: 'Só no turbo dá para chegar do outro lado',
    turbo: [[10, 26]],
    build: (b) => b.straight(38).rail('none').straight(14, { dy: 3.6, sharp: true }).gap(36, -7).straight(22, { dy: -2 }).rail('both').straight(30),
  },
  {
    id: 'ilhas', name: 'Ilhas', hint: 'Três buracos em sequência',
    turbo: [[12, 14]],
    build: (b) => b.straight(30).rail('none').gap(7, -0.8).straight(18).gap(8, -0.9).straight(18).gap(9, -1).straight(12).rail('both').straight(18),
  },
  {
    id: 'meia-pista', name: 'Meia pista', hint: 'Metade do chão sumiu, e troca de lado',
    build: (b) => b.straight(12).rail('none').straight(8, { edges: [-6, 0.4] }).straight(16)
      .straight(9, { edges: [-6, 6] }).straight(8).straight(9, { edges: [-0.4, 6] }).straight(16).straight(8, { edges: [-6, 6] }).rail('both').straight(12),
  },
  {
    id: 'mergulho', name: 'Mergulho', hint: 'Desce, ganha embalo e voa na crista',
    build: (b) => b.straight(10).rail('none').straight(36, { dy: -10 }).straight(30, { dy: 7 }).straight(26, { dy: -4 }).rail('both').straight(18),
  },
];
