import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        // Solo forzamos `three` y `motion`; dejamos que `import('p5')` se divida naturalmente
        // para que Rollup no meta helpers compartidos dentro del chunk de p5 (~1.2 MB).
        manualChunks: {
          three: ['three'],
          motion: ['gsap', 'lenis', 'aos'],
        },
      },
    },
  },
});
