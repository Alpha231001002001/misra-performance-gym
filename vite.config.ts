import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:3001' } },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/build/three.module.js') || id.includes('/node_modules/three/src/')) return 'three-core';
          if (id.includes('/node_modules/three/examples/jsm/')) return 'three-addons';
        },
      },
    },
  },
});
