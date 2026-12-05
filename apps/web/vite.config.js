import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // three.js ocupa unos 600 KB sin comprimir: es lo esperado
    chunkSizeWarningLimit: 900,
  },
});
