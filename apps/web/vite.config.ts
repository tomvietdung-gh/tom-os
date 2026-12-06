import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@tom-os/db': path.resolve(__dirname, '../../packages/db/src/index.ts'),
      '@tom-os/ui': path.resolve(__dirname, '../../packages/ui/src/index.ts'),
      '@tom-os/app-kit': path.resolve(__dirname, '../../packages/app-kit/src/index.ts'),
      '@tom-os/bridge': path.resolve(__dirname, '../../packages/bridge-sdk/src/index.ts'),
      '@tom-os/app-compass': path.resolve(__dirname, '../../packages/apps/tom-compass/src/index.ts'),
      '@tom-os/app-wealth': path.resolve(__dirname, '../../packages/apps/tom-wealth/src/index.ts'),
      '@tom-os/app-life': path.resolve(__dirname, '../../packages/apps/tom-life/src/index.ts'),
      '@tom-os/app-brain': path.resolve(__dirname, '../../packages/apps/tom-brain/src/index.ts'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(rawId) {
          const id = rawId.replace(/\\/g, '/');
          if (id.includes('/node_modules/lucide-react/')) return 'vendor-icons';
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/react-router') ||
            id.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            id.includes('/packages/db/') ||
            id.includes('/packages/ui/') ||
            id.includes('/packages/app-kit/')
          ) {
            return 'os-core';
          }
          if (id.includes('/packages/bridge-sdk/')) {
            return 'os-bridge';
          }
          // Keep lightweight manifests & storage helpers in os-core so app chunks stay 100% lazy
          const isManifestOrLite =
            id.endsWith('/src/index.ts') ||
            id.endsWith('/src/manifest.ts') ||
            id.endsWith('/src/manifest.tsx') ||
            id.endsWith('/src/pokerStorage.ts');
          if (isManifestOrLite && id.includes('/packages/apps/')) return 'os-core';

          if (id.includes('/packages/apps/tom-compass/')) return 'app-compass';
          if (id.includes('/packages/apps/tom-wealth/')) return 'app-wealth';
          if (id.includes('/packages/apps/tom-life/')) return 'app-life';
          if (id.includes('/packages/apps/tom-brain/')) return 'app-brain';
          if (id.includes('/packages/apps/mtt-poker-academy/')) return 'app-poker';
          return undefined;
        },
      },
    },
  },
});
