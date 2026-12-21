import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const proxy = { '/api': { target: 'http://127.0.0.1:' + (process.env.PORT || 3333), changeOrigin: false } };
export default defineConfig({
  plugins: [react()],
  css: { postcss: { plugins: [] } },
  server: {
    host: '127.0.0.1', port: 5173, proxy, cors: false,
    fs: { allow: [fileURLToPath(new URL('.', import.meta.url))] },
  },
  preview: { host: '127.0.0.1', proxy, cors: false },
});
