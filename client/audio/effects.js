// Sons curtos sintetizados: nenhum arquivo para baixar e nenhum direito autoral para se preocupar.
let noise;

function whiteNoise(context) {
  if (noise) return noise;
  noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

// Volume que sobe até `peak` em `attack` segundos e some até o fim.
function envelope(context, at, peak, attack, duration) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  return gain;
}

export function burst(context, out, { type = 'bandpass', from, to = from, q = 1, peak, attack = 0.005, duration, delay = 0 }) {
  const at = context.currentTime + delay;
  const source = context.createBufferSource();
  source.buffer = whiteNoise(context);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + duration);
  source.connect(filter).connect(envelope(context, at, peak, attack, duration)).connect(out);
  source.start(at, Math.random());
  source.stop(at + duration + 0.05);
}

export function tone(context, out, { type = 'sine', from, to = from, peak, attack = 0.005, duration, delay = 0 }) {
  const at = context.currentTime + delay;
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, at);
  oscillator.frequency.exponentialRampToValueAtTime(to, at + duration);
  oscillator.connect(envelope(context, at, peak, attack, duration)).connect(out);
  oscillator.start(at);
  oscillator.stop(at + duration + 0.05);
}

// Chiado contínuo (chuva). Parar: stop() do que ele devolve.
export function hiss(context, out, level) {
  const source = context.createBufferSource();
  source.buffer = whiteNoise(context);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1800;
  const gain = context.createGain();
  gain.gain.value = level;
  source.connect(filter).connect(gain).connect(out);
  source.start();
  return source;
}
