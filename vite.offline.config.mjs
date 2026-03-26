import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    'process.env': '{}',
  },
  build: {
    outDir: 'html-offline-build',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: resolve(process.cwd(), 'src/offline-main.tsx'),
      name: 'FashionRetailDashboardOffline',
      formats: ['iife'],
      fileName: () => 'dashboard.js',
    },
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => {
          const names = Array.isArray(assetInfo.names) ? assetInfo.names : [];
          const isCss = names.some((name) => name.endsWith('.css')) || assetInfo.name?.endsWith('.css');
          return isCss ? 'dashboard.css' : '[name][extname]';
        },
      },
    },
  },
});
