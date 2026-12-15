import { campaignPlugin } from './tools/campaignPlugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [campaignPlugin()],
  base: './',
  server: {
    watch: {
      ignored: [
        '**/public/levels/lab-*.json',
        '**/public/levels/manifest.json',
        '**/public/levels/.manifest-*',
        '**/.harness-game/**',
      ],
    },
    port: 5173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
