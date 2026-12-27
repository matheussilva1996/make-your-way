// O que cada um aprontou na partida, e os prêmios do fim.
export const newStats = () => ({ falls: 0, sabotage: 0, powers: 0 });
export const addStats = (total, extra) => { for (const key of Object.keys(total)) total[key] += extra[key]; };

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const AWARDS = [
  { stat: 'falls', icon: '💥', title: 'Mais explosões', text: (n) => plural(n, 'queda', 'quedas') },
  { stat: 'sabotage', icon: '😈', title: 'Maior sabotador', text: (n) => `derrubou ${plural(n, 'rival', 'rivais')}` },
  { stat: 'powers', icon: '⚡', title: 'Mais poderes', text: (n) => plural(n, 'usado', 'usados') },
];

// Cada prêmio vai para o maior número (empate divide). Ninguém pontuou: o prêmio não sai.
export function awards(players, crash) {
  const list = AWARDS.map(({ stat, icon, title, text }) => {
    const best = Math.max(...players.map(({ stats }) => stats[stat]));
    return best > 0 && { icon, title, text: text(best), ids: players.filter(({ stats }) => stats[stat] === best).map(({ id }) => id) };
  });
  if (crash && players.some(({ id }) => id === crash.car)) list.push({ icon: '🎬', title: 'Melhor batida', text: 'a do replay', ids: [crash.car] });
  return list.filter(Boolean);
}
