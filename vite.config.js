import { defineConfig } from 'vite';

// base './' hace que la app funcione desde cualquier carpeta (útil para GitHub Pages en la etapa 7).
export default defineConfig({
  base: './',
  server: { host: true },
});
