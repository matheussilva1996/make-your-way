import * as THREE from 'three';

const cache = new Map();

// Textura desenhada em código, feita uma vez só.
function drawn(key, [width, height], paint, repeat = false) {
  if (!cache.has(key)) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    paint(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    cache.set(key, texture);
  }
  return cache.get(key);
}

export const glow = () => drawn('glow', [128, 128], (ctx, w) => {
  const light = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  light.addColorStop(0, '#ffffff'); light.addColorStop(0.3, '#ffffffaa'); light.addColorStop(1, '#ffffff00');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, w);
});

// Asfalto com grão e faixa tracejada no meio; 12 m de pista por repetição.
export const deck = () => drawn('deck', [512, 512], (ctx, w) => {
  ctx.fillStyle = '#4a4f63';
  ctx.fillRect(0, 0, w, w);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? '#ffffff0b' : '#0000000f';
    ctx.fillRect(Math.random() * w, Math.random() * w, 2.5, 2.5);
  }
  ctx.fillStyle = '#ffffff10';
  ctx.fillRect(0, 0, w, 6); // emenda das placas
  ctx.fillStyle = '#eef0ff';
  for (const y of [0.12, 0.62]) ctx.fillRect(w / 2 - 6, y * w, 12, w * 0.26);
}, true);

export const chevrons = () => drawn('chevrons', [128, 128], (ctx, w) => {
  ctx.fillStyle = '#ffb200';
  ctx.fillRect(0, 0, w, w);
  ctx.strokeStyle = '#fff6c9';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(8, w * 0.8); ctx.lineTo(w / 2, w * 0.3); ctx.lineTo(w - 8, w * 0.8);
  ctx.stroke();
}, true);

export const checker = () => drawn('checker', [256, 64], (ctx, w, h) => {
  for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) {
    ctx.fillStyle = (x + y) % 2 ? '#14161f' : '#ffffff';
    ctx.fillRect(x * 32, y * 32, 32, 32);
  }
});

export const text = (value, { size = [256, 64], color = '#fff', background, font = 40 } = {}) => drawn(`t:${value}:${color}:${background}:${size}`, size, (ctx, w, h) => {
  if (background) { ctx.fillStyle = background; ctx.beginPath(); ctx.roundRect(0, 0, w, h, h / 2.6); ctx.fill(); }
  ctx.font = `800 ${font}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, w / 2, h / 2 + 2, w - 16);
});

const speckle = (ctx, w, count, colors, size = 3) => {
  for (let i = 0; i < count; i++) { ctx.fillStyle = colors[i % colors.length]; ctx.fillRect(Math.random() * w, Math.random() * w, size, size); }
};

// Chãos dos cenários.
export const snowfield = () => drawn('snow', [256, 256], (ctx, w) => {
  ctx.fillStyle = '#eaf2fb';
  ctx.fillRect(0, 0, w, w);
  speckle(ctx, w, 700, ['#ffffff', '#d6e4f3'], 5);
}, true);

export const sand = () => drawn('sand', [256, 256], (ctx, w) => {
  ctx.fillStyle = '#e3b574';
  ctx.fillRect(0, 0, w, w);
  ctx.lineWidth = 5;
  for (let y = 0; y < 8; y++) { // ondas que emendam nas bordas
    ctx.strokeStyle = y % 2 ? '#d3a05e' : '#efc88c';
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y * 32 + 16 + Math.sin((x / w) * Math.PI * 4 + y) * 7);
    ctx.stroke();
  }
}, true);

export const asphaltGrid = () => drawn('streets', [256, 256], (ctx, w) => {
  ctx.fillStyle = '#2a2740';
  ctx.fillRect(0, 0, w, w);
  ctx.fillStyle = '#3d3858';
  ctx.fillRect(26, 26, w - 52, w - 52);
  ctx.fillStyle = '#ffcf87';
  for (let i = 0; i < 8; i++) { ctx.fillRect(10, i * 32 + 14, 5, 5); ctx.fillRect(i * 32 + 14, 10, 5, 5); }
}, true);

// Fachada: 8 x 8 janelas, umas acesas. O canto (0, 0) é parede lisa, usado no telhado.
export const windows = () => drawn('windows', [128, 128], (ctx, w) => {
  ctx.fillStyle = '#26233d';
  ctx.fillRect(0, 0, w, w);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    ctx.fillStyle = ['#ffd58a', '#3a3660', '#3a3660', '#ffb765', '#4a4678', '#3a3660'][(x * 5 + y * 3 + ((x * y) % 7)) % 6];
    ctx.fillRect(x * 16 + 4, y * 16 + 3, 9, 9);
  }
}, true);
