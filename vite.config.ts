import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {readFileSync} from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const version: string = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')).version;
// Cada publicação tem um build diferente: é o que o atualizador compara.
const build = (process.env.VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 7) || Date.now().toString(36);

export default defineConfig(() => {
  return {
    define: {__APP_VERSION__: JSON.stringify(version), __APP_BUILD__: JSON.stringify(build)},
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'version-json',
        generateBundle() {
          this.emitFile({type: 'asset', fileName: 'version.json', source: JSON.stringify({version, build})});
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
