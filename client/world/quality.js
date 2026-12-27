// Níveis de gráfico. pixelRatio: nitidez máxima. shadow: tamanho do mapa de sombra (0 = sem sombra).
// scenery: parte dos prédios, pinheiros e pedras que aparece. drops: parte da chuva e do confete.
export const QUALITY = {
  baixa: { label: 'Baixa', hint: 'Para celular simples: sem sombras nem nuvens', pixelRatio: 1, shadow: 0, clouds: false, bloom: false, scenery: 0.35, drops: 0.25 },
  media: { label: 'Média', hint: 'Sombras, nuvens e mais cenário', pixelRatio: 1.5, shadow: 1024, clouds: true, bloom: false, scenery: 0.7, drops: 0.6 },
  alta: { label: 'Alta', hint: 'Tudo ligado, com brilho nas luzes', pixelRatio: 2, shadow: 2048, clouds: true, bloom: true, scenery: 1, drops: 1 },
};

// Primeira vez neste aparelho: computador na alta, celular na média e celular fraco na baixa.
export function suggestQuality() {
  if (!matchMedia('(pointer: coarse)').matches) return 'alta';
  return (navigator.hardwareConcurrency ?? 8) <= 4 || (navigator.deviceMemory ?? 8) <= 3 ? 'baixa' : 'media';
}
