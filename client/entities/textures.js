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
