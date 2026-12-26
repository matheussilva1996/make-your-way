import { defineConfig } from 'vite';

export default defineConfig({
  root: 'client',
  publicDir: '../public',
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 6000 }, // o Rapier traz o WebAssembly dentro do arquivo
  server: {
    host: true,
    port: 5320,
    proxy: { '/ws': { target: `ws://localhost:${process.env.PORT ?? 3000}`, ws: true } },
  },
});
