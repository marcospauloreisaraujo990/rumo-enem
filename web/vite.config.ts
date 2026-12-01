/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Em desenvolvimento, /api vai para a API local (porta 3333). Assim não há problema de CORS.
const proxy = { '/api': { target: 'http://localhost:3333', changeOrigin: true } };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true, proxy },
  preview: { port: 4173, host: true, proxy },
  test: { include: ['src/**/*.test.ts'] },
});
