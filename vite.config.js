import { defineConfig } from 'vite';

// base: la app se publica en https://tfran173.github.io/tarde-de-oleo/ (GitHub Pages).
export default defineConfig({
  base: '/tarde-de-oleo/',
  server: { host: true },
});
