// Trechos simples. Todo trecho começa e termina plano e na largura padrão, para encaixar em qualquer outro.
export const BASIC = [
  {
    id: 'reta', name: 'Reta', hint: 'Com mureta dos dois lados', safe: true,
    build: (b) => b.straight(62),
  },
  {
    id: 'reta-turbo', name: 'Reta aberta', hint: 'Larga e sem mureta: bom lugar para empurrar', safe: true,
    build: (b) => b.straight(10).rail('none').straight(56).rail('both').straight(8),
  },
  {
    id: 'prancha', name: 'Prancha', hint: 'Estreita e sem mureta', safe: true,
    build: (b) => b.straight(8).rail('none').width(2.6, 12).straight(38).width(6, 10).rail('both').straight(8),
  },
  {
    id: 'lombadas', name: 'Lombadas', hint: 'O carro sai do chão se passar rápido', safe: true,
    build: (b) => b.straight(12).rail('none').straight(56, { bumps: [4, 1.5] }).rail('both').straight(14),
  },
  {
    id: 'ladeira', name: 'Ladeira', hint: 'Subida íngreme',
    build: (b) => b.straight(10).straight(52, { dy: 15 }).straight(16),
  },
  {
    id: 'despenhadeiro', name: 'Despenhadeiro', hint: 'Descida íngreme, sem mureta',
    build: (b) => b.straight(10).rail('none').straight(54, { dy: -17 }).rail('both').straight(18),
  },
];
