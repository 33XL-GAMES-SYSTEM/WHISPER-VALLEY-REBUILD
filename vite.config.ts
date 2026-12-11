import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 3000,
    host: true,
    open: false,
  },
  preview: {
    port: 4173,
    host: true,
  },
  optimizeDeps: {
    include: ['phaser', 'gsap', 'tone', 'zustand'],
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'phaser',
              test: /node_modules[\\/]phaser/,
              priority: 30,
            },
            {
              name: 'vendor',
              test: /node_modules[\\/](tone|gsap|zustand|tweakpane)/,
              priority: 20,
            },
            {
              name: 'procedural-cutscenes',
              test: /src[\\/]procedural[\\/]cutscenes/,
              priority: 15,
            },
            {
              name: 'procedural-map',
              test: /src[\\/]procedural[\\/]map/,
              priority: 15,
            },
            {
              name: 'procedural-assets',
              test: /src[\\/]procedural[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
