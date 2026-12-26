// Desenvolvimento: servidor do jogo (reinicia sozinho) e Vite (recarrega a página), juntos.
import { spawn } from 'node:child_process';

const run = (...args) => spawn(process.execPath, args, { stdio: 'inherit' });
const children = [run('--watch', 'server/index.js'), run('node_modules/vite/bin/vite.js')];
const stop = () => { children.forEach((child) => child.kill()); process.exit(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
children.forEach((child) => child.on('exit', stop));
