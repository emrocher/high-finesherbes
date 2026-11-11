import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// En dev, le serveur Node tourne sur :3001 ; Vite proxifie l'API et les websockets.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@shared': path.resolve(__dirname, '../server/src/shared') },
  },
  server: {
    port: 5173,
    host: true, // accessible depuis les téléphones du réseau local
    fs: { allow: ['..'] },
    proxy: {
      '/api': 'http://localhost:3001',
      '/socket.io': { target: 'http://localhost:3001', ws: true },
    },
  },
});
