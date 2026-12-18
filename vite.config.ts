/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const rootDir = import.meta.dirname ?? process.cwd();

// After the build: give the service worker a version that changes with every build and the
// list of built files to precache, and write a SPA fallback page (200.html).
function finishBuild() {
  return {
    name: 'solarscribe-finish-build',
    apply: 'build' as const,
    closeBundle(error?: Error): void {
      if (error) return;
      const dist = path.resolve(rootDir, 'dist');
      const indexPath = path.resolve(dist, 'index.html');
      if (!fs.existsSync(indexPath)) return;
      fs.copyFileSync(indexPath, path.resolve(dist, '200.html'));

      const assetsDir = path.resolve(dist, 'assets');
      const assets = fs.existsSync(assetsDir)
        ? fs.readdirSync(assetsDir).filter((f) => /\.(js|css|woff2)$/.test(f)).sort().map((f) => `assets/${f}`)
        : [];
      const version = crypto
        .createHash('sha256')
        .update(fs.readFileSync(indexPath))
        .update(assets.join('|'))
        .digest('hex')
        .slice(0, 10);

      const swPath = path.resolve(dist, 'sw.js');
      if (fs.existsSync(swPath)) {
        let sw = fs.readFileSync(swPath, 'utf8');
        sw = sw.replace(/const VERSION = '[^']*'; \/\/ @build:version/, `const VERSION = '${version}';`);
        sw = sw.replace(/const BUILD_ASSETS = \[\]; \/\/ @build:assets/, `const BUILD_ASSETS = ${JSON.stringify(assets)};`);
        fs.writeFileSync(swPath, sw);
      }
    },
  };
}

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')).version) },
  plugins: [react(), tailwindcss(), finishBuild()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, '.'),
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
});
