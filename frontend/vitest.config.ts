import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    // jsdom simula o navegador (DOM, eventos) para testar componentes React sem abrir um.
    environment: 'jsdom',
    setupFiles: ['./src/test-setup/setup.ts'],
  },
});
