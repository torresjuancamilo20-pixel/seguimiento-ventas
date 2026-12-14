import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Build estático con rutas relativas: se publica en /partnerx/ del sitio.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: '../partnerx', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
});
