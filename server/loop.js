// Chama step() 60 vezes por segundo em média, recuperando pequenos atrasos do setTimeout.
export function startLoop(step, rate) {
  const interval = 1000 / rate;
  let next = performance.now();
  let timer;
  const run = () => {
    const now = performance.now();
    if (now - next > 250) next = now; // travou (deploy, máquina ocupada): não tenta recuperar tudo
    while (next <= now) { step(); next += interval; }
    timer = setTimeout(run, Math.max(0, next - performance.now()));
  };
  run();
  return () => clearTimeout(timer);
}
