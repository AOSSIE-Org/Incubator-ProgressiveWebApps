import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function precacheAssetsPlugin(): Plugin {
  return {
    name: 'scrubroom-precache-assets',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) return;

      const assetUrls = fs
        .readdirSync(assetsDir)
        .filter((name) => /\.(js|css|svg|png|woff2?)$/i.test(name))
        .filter((name) => !name.startsWith('transformers.web-') && !name.startsWith('ort-') && !name.startsWith('tesseract'))
        .map((name) => `'./assets/${name}'`);

      const swSource = fs.readFileSync(swPath, 'utf8');
      const injected = swSource.replace('/* __SCRUBROOM_BUILD_ASSETS__ */', assetUrls.join(',\n  '));
      fs.writeFileSync(swPath, injected, 'utf8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), precacheAssetsPlugin()],
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
