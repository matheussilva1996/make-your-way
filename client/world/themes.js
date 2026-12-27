// Cores e luzes de cada cenário (SCENES em shared/config/game.js). As cores do céu são lineares, antes do ajuste de tom.
// ground: chão a perder de vista (sem ele, mar). bright: reforço nas cores do céu. props: o que Scenery.js espalha em volta da pista.
export const THEMES = {
  mar: {
    top: '#1768e6', horizon: '#b5e6ff', low: '#0a78ab', bright: 1.35, cloud: '#ffffff', clouds: 1, stars: 0,
    sun: '#fff1d6', sunPower: 2.6, sky: '#cfeaff', soil: '#5f6f8f', fill: 1.3, fog: [220, 900], env: 0.5,
  },
  noite: {
    top: '#050a24', horizon: '#26356e', low: '#0a1438', cloud: '#35437c', clouds: 0.55, stars: 1,
    sun: '#a9c2ff', sunPower: 1.3, sky: '#7f97e8', soil: '#27305c', fill: 1.25, fog: [200, 850], env: 0.32, neon: 0.75, dark: true,
  },
  neve: {
    top: '#6fa3dc', horizon: '#e9f2fb', low: '#e9f2fb', cloud: '#ffffff', clouds: 0.8, stars: 0,
    sun: '#fff6e8', sunPower: 2.1, sky: '#e6f1ff', soil: '#9fb4cc', fill: 1.35, fog: [160, 720], env: 0.5, ground: 'snow', props: 'neve',
  },
  deserto: {
    top: '#3c8fd6', horizon: '#fbdcae', low: '#fbdcae', cloud: '#fff3dc', clouds: 0.35, stars: 0,
    sun: '#ffe2ac', sunPower: 3, sky: '#ffe9c8', soil: '#b9834c', fill: 1.15, fog: [200, 850], env: 0.45, ground: 'sand', props: 'deserto',
  },
  cidade: {
    top: '#2b2a6b', horizon: '#ff9a6b', low: '#ff9a6b', cloud: '#ffb08a', clouds: 0.8, stars: 0.35,
    sun: '#ffb27a', sunPower: 1.9, sky: '#b9a4e8', soil: '#4a4468', fill: 1.35, fog: [150, 700], env: 0.4, neon: 0.3, dark: true, ground: 'streets', props: 'cidade',
  },
};
