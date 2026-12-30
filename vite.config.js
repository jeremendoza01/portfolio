import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: /^lottie-web$/, replacement: 'lottie-web/build/player/lottie_light' },
    ],
  },
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        // Separamos `three`, `motion` y `anime`; `lottie-web` (lottie_light) y `p5Bundle` (p5 2D modular)
        // se cargan dinámicamente en chunks propios sin inflar el bundle inicial.
        manualChunks: {
          three: ['three'],
          motion: ['gsap', 'lenis', 'aos'],
          anime: ['animejs'],
        },
      },
    },
  },
});
